// Action à deux personnes `PSP_SETTLEMENT` : virement d'un PSP vers la banque (mission MU, WP10 ;
// FR-008 à FR-011 ; ADR-429). Demandeur ET valideur sont `PLATFORM_ADMIN` et distincts (service
// d'approbation, `guardDecision` ET base). La demande n'écrit rien. À l'exécution, dans la
// transaction de l'approbation : écriture par le moteur (qui applique la matrice des statuts, la
// base ne la contrôlant pas), PUIS `record_psp_settlement`, qui relit demande et écriture, borne le
// montant au solde du PSP et l'unicité de la référence. Un échec annule l'écriture et passe la
// demande à `FAILED`. Aucun autre chemin n'écrit un `PSP_SETTLEMENT`. A FAIRE RELIRE PAR UNE
// PERSONNE (argent, deux personnes).
import { Injectable } from '@nestjs/common';
import { ApprovalActionRegistry, type ApprovalActionDefinition } from '../approval/action-registry';
import type { ApprovalRequestDto } from '../approval/approval.mapper';
import { ApprovalService, type ApprovalActor } from '../approval/approval.service';
import { AuditService } from '../audit/audit.service';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { resolveProblem } from '../errors/problem.filter';
import { isSqlError } from '../errors/sqlstate-map';
import { LedgerEngineService } from '../ledger/ledger-engine.service';
import { isUuid, notFound, unprocessable } from '../organization/platform/platform.dto';

/** Seul rôle qui demande et approuve : le contrat nomme celui-là, jamais d'autre. */
export const PSP_SETTLEMENT_ROLES = ['PLATFORM_ADMIN'] as const;

export const BANK_REFERENCE_MAX = 200;

/** Canal d'un compte `A-PSP-<canal>` : jamais un code de compte arbitraire. */
const CHANNEL = /^[A-Z0-9][A-Z0-9_]{0,63}$/;

/**
 * Points de code refusés dans une référence : ceux de la contrainte
 * `psp_settlement_bank_reference_check` (0148), contrôles, espaces autres que l'espace ordinaire,
 * caractères sans chasse ou de sens d'écriture.
 */
const FORBIDDEN_IN_REFERENCE: ReadonlyArray<readonly [number, number]> = [
  [0x0000, 0x001f],
  [0x007f, 0x00a0],
  [0x00ad, 0x00ad],
  [0x034f, 0x034f],
  [0x061c, 0x061c],
  [0x115f, 0x1160],
  [0x1680, 0x1680],
  [0x17b4, 0x17b5],
  [0x180b, 0x180f],
  [0x2000, 0x200f],
  [0x2028, 0x202f],
  [0x205f, 0x206f],
  [0x2800, 0x2800],
  [0x3000, 0x3000],
  [0x3164, 0x3164],
  [0xfe00, 0xfe0f],
  [0xfeff, 0xfeff],
  [0xffa0, 0xffa0],
  [0xfff0, 0xfffb],
  [0xe0000, 0xe0fff],
];

const forbidden = (character: string): boolean => {
  const point = character.codePointAt(0)!;
  return FORBIDDEN_IN_REFERENCE.some(([from, to]) => point >= from && point <= to);
};

export interface PspSettlementPayload {
  ledger_id: string;
  channel: string;
  amount: number;
  bank_reference: string;
  /** Portée figée à la demande : l'événement du grand livre, lu en base. */
  scope_type: 'EVENT';
  scope_id: string;
}

export interface PspSettlementInput {
  channel: string;
  amount: number;
  bankReference: string;
}

const FIELDS = new Set([
  'ledger_id',
  'channel',
  'amount',
  'bank_reference',
  'scope_type',
  'scope_id',
]);

/** Refus de l'exécution : la demande passe FAILED avec ce motif lisible. */
const SQL_FAILURES: Readonly<Record<string, string>> = {
  CL007: 'Montant supérieur au solde du PSP au moment de l’exécution.',
  CL103: 'Référence bancaire déjà enregistrée pour ce PSP.',
  CL104: 'Virement non enregistré : demande et écriture incohérentes.',
  CL041: 'Virement non enregistré : auteur et valideur doivent être administrateurs.',
  CL003: 'Grand livre verrouillé : virement impossible.',
  CL004: 'Événement en clôture : virement impossible.',
  CL005: 'Période close : virement impossible.',
  '23514': 'Virement non enregistré : référence bancaire refusée.',
};

/** Canal, montant et référence d'un corps ou d'une charge ; refus : 422. */
export function validateSettlementInput(raw: {
  channel?: unknown;
  amount?: unknown;
  bank_reference?: unknown;
}): PspSettlementInput {
  const { channel, amount } = raw;
  // Forme NFC : la même référence composée ou décomposée est un seul virement (OP-N396).
  const reference =
    typeof raw.bank_reference === 'string' ? raw.bank_reference.normalize('NFC') : undefined;
  if (typeof channel !== 'string' || !CHANNEL.test(channel))
    throw unprocessable('channel : canal d’un compte PSP du grand livre attendu.');
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0)
    throw unprocessable('amount : entier strictement positif attendu.');
  if (
    reference === undefined ||
    reference.trim() === '' ||
    [...reference].length > BANK_REFERENCE_MAX ||
    [...reference].some(forbidden)
  )
    throw unprocessable(
      `bank_reference : texte d’une ligne de 1 à ${BANK_REFERENCE_MAX} caractères visibles.`,
    );
  return { channel, amount, bankReference: reference.trim() };
}

@Injectable()
export class PspSettlementActions {
  constructor(
    registry: ApprovalActionRegistry,
    private readonly engine: LedgerEngineService,
    private readonly approvals: ApprovalService,
    private readonly audit: AuditService,
  ) {
    registry.register(this.definition() as ApprovalActionDefinition);
  }

  /**
   * Demande : événement du grand livre lu en base, PSP avec un compte dans ce grand livre (422),
   * référence libre (409). Rien n'est écrit au grand livre.
   */
  async request(
    client: TxClient,
    operatorId: string,
    ledgerId: string,
    input: PspSettlementInput,
    actor: ApprovalActor,
  ): Promise<ApprovalRequestDto> {
    if (!isUuid(ledgerId)) throw notFound();
    const { rows } = await client.query<{ scope_id: string }>(
      `SELECT scope_id FROM ledger WHERE id = $1 AND scope_type = 'EVENT'`,
      [ledgerId],
    );
    const eventId = rows[0]?.scope_id;
    if (!eventId) throw notFound();
    const account = await client.query(
      `SELECT 1 FROM account WHERE ledger_id = $1 AND code = 'A-PSP-' || $2 AND purpose = 'PSP'`,
      [ledgerId, input.channel],
    );
    if (account.rows.length === 0)
      throw unprocessable('channel : aucun compte de ce PSP dans ce grand livre.');
    const taken = await client.query(
      `SELECT 1 FROM psp_settlement
        WHERE ledger_id = $1 AND channel = $2 AND lower(btrim(bank_reference)) = lower(btrim($3))`,
      [ledgerId, input.channel, input.bankReference],
    );
    if (taken.rows.length > 0)
      throw new ProblemException('CONFLICT_STATE', {
        detail: 'Référence bancaire déjà enregistrée pour ce PSP.',
      });
    const payload: PspSettlementPayload = {
      ledger_id: ledgerId.toLowerCase(),
      channel: input.channel,
      amount: input.amount,
      bank_reference: input.bankReference,
      scope_type: 'EVENT',
      scope_id: eventId,
    };
    const request = await this.approvals.request(
      client,
      operatorId,
      { action: 'PSP_SETTLEMENT', targetId: payload.ledger_id, payload },
      actor,
    );
    await this.audit.record(client, {
      ...actor.audit,
      operatorId,
      action: 'PSP_SETTLEMENT_REQUESTED',
      objectType: 'approval_request',
      objectId: request.approval_request_id,
      after: {
        ledger_id: payload.ledger_id,
        channel: input.channel,
        amount: input.amount,
        bank_reference: input.bankReference,
      },
    });
    return request;
  }

  private definition(): ApprovalActionDefinition<PspSettlementPayload> {
    return {
      action: 'PSP_SETTLEMENT',
      requiredRole: 'PLATFORM_ADMIN',
      scopeOf: (payload) => ({ type: 'EVENT', id: payload.scope_id }),
      validate: validatePayload,
      // Avant `decide` : un refus laisse la demande PENDING.
      guardDecision: async ({ request, actor }, decision) => {
        if (decision === 'APPROVE' && actor.principal.userId === request.requested_by)
          throw new ProblemException('FORBIDDEN', {
            detail: 'Le virement PSP est approuvé par une autre personne que le demandeur.',
          });
      },
      execute: async (client, { request, payload, requestedBy, approvedBy }) => {
        if (request.target_id !== payload.ledger_id)
          throw new ProblemException('VALIDATION_FAILED', {
            status: 422,
            detail: 'Le grand livre visé par la demande n’est pas celui de sa charge utile.',
          });
        try {
          const { rows } = await client.query<{ scope_id: string; currency: string; now: Date }>(
            `SELECT l.scope_id, trim(l.currency) AS currency, clock_timestamp() AS now
               FROM ledger l WHERE l.id = $1 AND l.scope_type = 'EVENT'`,
            [payload.ledger_id],
          );
          const ledger = rows[0];
          if (!ledger || ledger.scope_id !== payload.scope_id)
            throw new ProblemException('VALIDATION_FAILED', {
              status: 422,
              detail: 'La portée de la demande n’est pas l’événement du grand livre.',
            });
          const written = await this.engine.execute(client, {
            type: 'PSP_SETTLEMENT',
            source: 'BACKOFFICE',
            // Un virement par demande.
            idempotencyKey: `psp-settlement:${request.id}`,
            occurredAt: ledger.now,
            ledgerId: payload.ledger_id,
            eventId: ledger.scope_id,
            currency: ledger.currency,
            createdBy: requestedBy,
            approvedBy,
            payload: { channel: payload.channel, net: BigInt(payload.amount) },
            metadata: {
              approval_request_id: request.id,
              bank_reference: payload.bank_reference,
            },
          });
          if (!written.transactionId || written.replayed)
            throw new ProblemException('IDEMPOTENCY_KEY_REUSED', {
              detail: 'Cette demande a déjà écrit un virement.',
            });
          await client.query('SELECT record_psp_settlement($1, $2, $3::bigint, $4, $5, $6)', [
            payload.ledger_id,
            payload.channel,
            String(payload.amount),
            payload.bank_reference,
            request.id,
            written.transactionId,
          ]);
          return {
            result: { transaction_id: written.transactionId, amount: payload.amount },
            executedTxId: written.transactionId,
          };
        } catch (error) {
          throw failure(error);
        }
      },
    };
  }
}

/** Refus SQL connu → erreur métier avec un motif lisible ; le reste repart tel quel. */
function failure(error: unknown): unknown {
  if (!isSqlError(error) || !(error.code in SQL_FAILURES)) return error;
  const problem = resolveProblem(error);
  return new ProblemException(problem.code, {
    status: problem.status,
    detail: SQL_FAILURES[error.code]!,
  });
}

/** Charge figée : les six clés exactement (une clé absente ferait échouer la base). */
function validatePayload(raw: unknown): PspSettlementPayload {
  const p = (typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? raw : {}) as Record<
    string,
    unknown
  >;
  const foreign = Object.keys(p).filter((key) => !FIELDS.has(key));
  if (foreign.length > 0) throw unprocessable(`Champ hors de l’action : ${foreign.join(', ')}.`);
  if (!isUuid(p.ledger_id) || !isUuid(p.scope_id) || p.scope_type !== 'EVENT')
    throw unprocessable('ledger_id, scope_type (EVENT) et scope_id attendus.');
  const input = validateSettlementInput(p);
  return {
    ledger_id: p.ledger_id,
    channel: input.channel,
    amount: input.amount,
    bank_reference: input.bankReference,
    scope_type: 'EVENT',
    scope_id: p.scope_id,
  };
}
