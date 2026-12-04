// Action à deux personnes `DESK_DEBT_WRITEOFF` : passage de la dette du guichet en créance sur le prestataire
// (mission J, WP06 ; ADR-313, FR-006, SC-003 ; modèle : `cash-deposit-action.ts`). Demandeur ET valideur sont
// `PLATFORM_ADMIN` et distincts (service d'approbation, `guardDecision` ET base). Jamais avant la date
// d'ouverture (`desk_debt_writeoff_open_at` : fin de l'événement + délai de plateforme) : la demande le refuse
// d'avance, la base le refuse à l'écriture (`CL019`). À l'exécution, le montant est relu : un dépôt arrivé entre
// la demande et l'approbation passe la demande en `FAILED` sans écriture. Écriture `DESK_DEBT_TO_OPERATOR`
// en source `BACKOFFICE`. La portée est lue en base (événement du grand livre), jamais d'un corps.
import { Injectable } from '@nestjs/common';
import { ApprovalActionRegistry, type ApprovalActionDefinition } from '../approval/action-registry';
import type { ApprovalRequestDto } from '../approval/approval.mapper';
import { ApprovalService, type ApprovalActor } from '../approval/approval.service';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { resolveProblem } from '../errors/problem.filter';
import { isSqlError } from '../errors/sqlstate-map';
import type { StaffRole } from '../identity/roles.decorator';
import { exercisedRole, resolveChain } from '../identity/scope-resolver';
import { LedgerEngineService } from '../ledger/ledger-engine.service';
import { isUuid, objectBody, unprocessable } from '../organization/platform/platform.dto';
import { DeskDebtService } from './desk-debt.service';

/** Seul rôle qui demande et approuve : le contrat nomme celui-là, jamais d'autre (test de bornage). */
export const DESK_DEBT_WRITEOFF_ROLES = ['PLATFORM_ADMIN'] as const;

/** Motif : 500 caractères au plus (contrat `DeskDebtWriteoffRequest`). */
export const WRITEOFF_REASON_MAX = 500;

export interface DeskDebtWriteoffPayload {
  ledger_id: string;
  reason: string;
  /** Portée figée à la demande : l'événement du grand livre, lu en base. */
  scope_type: 'EVENT';
  scope_id: string;
}

const FIELDS = new Set(['ledger_id', 'reason', 'scope_type', 'scope_id']);

/** Refus de l'exécution : la demande passe FAILED avec ce motif lisible. */
const SQL_FAILURES: Readonly<Record<string, string>> = {
  CL007: 'Dette supérieure au transit : passage en créance impossible.',
  CL019: 'Le passage en créance n’est pas encore ouvert.',
  CL003: 'Grand livre verrouillé : passage en créance impossible.',
  CL005: 'Période close : passage en créance impossible.',
};

@Injectable()
export class DeskDebtWriteoffActions {
  constructor(
    registry: ApprovalActionRegistry,
    private readonly engine: LedgerEngineService,
    private readonly approvals: ApprovalService,
    private readonly debts: DeskDebtService,
  ) {
    registry.register(this.definition() as ApprovalActionDefinition);
  }

  /**
   * Demande : grand livre `PLATFORM` (409 sinon), dette à solder (409 sinon), date d'ouverture atteinte (409 qui
   * nomme la date). Le rôle de l'auteur est contrôlé par le service d'approbation (`PLATFORM_ADMIN`). Audit :
   * `APPROVAL_REQUESTED` du registre d'approbation.
   */
  async request(
    client: TxClient,
    operatorId: string,
    input: { ledgerId: string; reason: string },
    actor: ApprovalActor,
  ): Promise<ApprovalRequestDto> {
    const ledger = await this.debts.ledger(client, input.ledgerId);
    // Rôle avant tout autre contrôle : un autre rôle n'apprend rien de la dette (403, jamais 409).
    const chain = await resolveChain(client, { type: 'EVENT', id: ledger.eventId });
    if (!exercisedRole(actor.principal, DESK_DEBT_WRITEOFF_ROLES, chain))
      throw new ProblemException('FORBIDDEN');
    if (ledger.fundsModel !== 'PLATFORM')
      throw new ProblemException('CLOSING_CONDITION_NOT_MET', {
        status: 409,
        detail: 'Grand livre sans modèle plateforme : aucune dette de guichet à passer en créance.',
      });
    const state = await this.debts.state(client, ledger);
    if (state.outstanding <= 0)
      throw new ProblemException('CLOSING_CONDITION_NOT_MET', {
        status: 409,
        detail: 'Aucune dette du guichet à passer en créance.',
      });
    const { rows } = await client.query<{ opened: boolean }>(
      'SELECT clock_timestamp() >= desk_debt_writeoff_open_at($1) AS opened',
      [ledger.id],
    );
    if (!rows[0]!.opened)
      throw new ProblemException('CLOSING_CONDITION_NOT_MET', {
        status: 409,
        detail: `Passage en créance ouvert à partir du ${state.writeoff_opens_at ?? 'jour de clôture de l’événement'}.`,
        extensions: { writeoff_opens_at: state.writeoff_opens_at },
      });
    const payload: DeskDebtWriteoffPayload = {
      ledger_id: ledger.id,
      reason: input.reason,
      scope_type: 'EVENT',
      scope_id: ledger.eventId,
    };
    return this.approvals.request(
      client,
      operatorId,
      { action: 'DESK_DEBT_WRITEOFF', targetId: ledger.id, payload },
      actor,
    );
  }

  private definition(): ApprovalActionDefinition<DeskDebtWriteoffPayload> {
    return {
      action: 'DESK_DEBT_WRITEOFF',
      requiredRole: DESK_DEBT_WRITEOFF_ROLES as readonly StaffRole[],
      scopeOf: (payload) => ({ type: 'EVENT', id: payload.scope_id }),
      validate: validatePayload,
      // Avant `decide` (approuver comme refuser) : le valideur est une AUTRE personne que le demandeur
      // (le rôle `PLATFORM_ADMIN` est déjà exigé par `requiredRole`). Un refus laisse la demande PENDING.
      guardDecision: async ({ request, actor }, decision) => {
        if (decision === 'APPROVE' && actor.principal.userId === request.requested_by)
          throw new ProblemException('FORBIDDEN', {
            detail: 'Le passage en créance est approuvé par une autre personne que le demandeur.',
          });
      },
      execute: async (client, { request, payload, requestedBy, approvedBy }) => {
        if (request.target_id !== payload.ledger_id)
          throw new ProblemException('VALIDATION_FAILED', {
            status: 422,
            detail: 'Le grand livre visé par la demande n’est pas celui de sa charge utile.',
          });
        try {
          const ledger = await this.debts.ledger(client, payload.ledger_id);
          if (ledger.eventId !== payload.scope_id || ledger.fundsModel !== 'PLATFORM')
            throw new ProblemException('VALIDATION_FAILED', {
              status: 422,
              detail: 'La portée de la demande n’est pas l’événement d’un grand livre plateforme.',
            });
          // Dette relue À L'EXÉCUTION : un dépôt a pu arriver depuis la demande ; rien n'est écrit si elle est soldée.
          const { outstanding } = await this.debts.state(client, ledger);
          if (outstanding <= 0)
            throw new ProblemException('CLOSING_CONDITION_NOT_MET', {
              status: 409,
              detail: 'La dette du guichet est déjà soldée : rien à passer en créance.',
            });
          const { rows } = await client.query<{ now: Date }>('SELECT clock_timestamp() AS now');
          const written = await this.engine.execute(client, {
            type: 'DESK_DEBT_TO_OPERATOR',
            source: 'BACKOFFICE',
            // Un passage en créance par demande.
            idempotencyKey: `desk-debt-writeoff:${request.id}`,
            occurredAt: rows[0]!.now,
            ledgerId: ledger.id,
            eventId: ledger.eventId,
            currency: ledger.currency,
            createdBy: requestedBy,
            approvedBy,
            payload: { amount: BigInt(outstanding) },
            metadata: { approval_request_id: request.id, reason: payload.reason },
          });
          if (!written.transactionId || written.replayed)
            throw new ProblemException('IDEMPOTENCY_KEY_REUSED', {
              detail: 'Cette demande a déjà écrit un passage en créance.',
            });
          return {
            result: { transaction_id: written.transactionId, amount: outstanding },
            executedTxId: written.transactionId,
          };
        } catch (error) {
          throw failure(error);
        }
      },
    };
  }
}

/** Refus SQL connu → erreur métier avec un motif lisible (la demande passe FAILED) ; le reste repart tel quel. */
function failure(error: unknown): unknown {
  if (!isSqlError(error) || !(error.code in SQL_FAILURES)) return error;
  const problem = resolveProblem(error);
  return new ProblemException(problem.code, {
    status: problem.status,
    detail: SQL_FAILURES[error.code]!,
  });
}

/** Corps de la route : `{ reason }` seul, une ligne de 1 à 500 caractères. */
export function parseWriteoffBody(raw: unknown): { reason: string } {
  let body: Record<string, unknown>;
  try {
    body = objectBody(raw);
  } catch {
    throw unprocessable('Corps JSON (objet) attendu.');
  }
  const foreign = Object.keys(body).filter((key) => key !== 'reason');
  if (foreign.length > 0) throw unprocessable(`Champ inconnu : ${foreign.join(', ')}.`);
  return { reason: reason(body.reason) };
}

function reason(value: unknown): string {
  if (
    typeof value !== 'string' ||
    value.trim() === '' ||
    value.length > WRITEOFF_REASON_MAX ||
    /[\r\n]/.test(value)
  )
    throw unprocessable(`reason : texte d’une ligne de 1 à ${WRITEOFF_REASON_MAX} caractères.`);
  return value.trim();
}

function validatePayload(raw: unknown): DeskDebtWriteoffPayload {
  const p = (typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? raw : {}) as Record<
    string,
    unknown
  >;
  const foreign = Object.keys(p).filter((key) => !FIELDS.has(key));
  if (foreign.length > 0) throw unprocessable(`Champ hors de l’action : ${foreign.join(', ')}.`);
  if (!isUuid(p.ledger_id) || !isUuid(p.scope_id) || p.scope_type !== 'EVENT')
    throw unprocessable('ledger_id, scope_type (EVENT) et scope_id attendus.');
  return {
    ledger_id: p.ledger_id,
    reason: reason(p.reason),
    scope_type: 'EVENT',
    scope_id: p.scope_id,
  };
}
