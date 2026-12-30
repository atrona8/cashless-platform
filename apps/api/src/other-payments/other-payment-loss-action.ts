// Action à deux personnes `OTHER_PAYMENT_LOSS` (mission RS, WP10 ; ADR-351, ADR-74 ; FR-113 à
// FR-115). FICHIER À FAIRE RELIRE PAR UNE PERSONNE : écriture d'argent à deux. `ORGANIZER_ADMIN` ou
// `OPERATOR_ADMIN` de l'événement demande, une AUTRE personne du même rôle approuve : `ADJUSTMENT`
// source `BACKOFFICE` (payeur des écarts du contrat au débit, `A-TRANSIT` au crédit), puis
// `record_other_payment_loss` dans la MÊME transaction. La base refait ses gardes (CL082, CL007,
// deux personnes) : celles d'ici donnent le motif lisible, aucune ne remplace l'autre. La portée et
// l'achat sont lus en base, jamais du corps.
import { Injectable } from '@nestjs/common';
import { ApprovalActionRegistry, type ApprovalActionDefinition } from '../approval/action-registry';
import type { ApprovalRequestDto } from '../approval/approval.mapper';
import { ApprovalService } from '../approval/approval.service';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import type { StaffRole } from '../identity/roles.decorator';
import { LedgerEngineService } from '../ledger/ledger-engine.service';
import { isUuid, notFound, unprocessable } from '../organization/platform/platform.dto';
import type { TenantActor } from '../organization/tenant/tenant-access';
import { loadOtherPaymentLedger } from './other-payment-gaps.service';
import {
  ALREADY_CHARGED,
  amountOf,
  conflict,
  hasPendingRequest,
  lockRequest,
  objectOf,
  onlyFields,
  OTHER_PAYMENT_LOSS_ROLES,
  OVER_DEBT,
  readLossState,
  reasonOf,
  SESSION_NOT_CLOSED,
  sqlFailure,
  transitBalance,
} from './other-payment-loss-common';

export {
  LOSS_REASON_MAX,
  LOSS_REASON_MIN,
  OTHER_PAYMENT_LOSS_ROLES,
} from './other-payment-loss-common';

export interface OtherPaymentLossPayload {
  other_payment_id: string;
  amount: number;
  reason: string;
  /** Portée figée à la demande : l'événement du grand livre de l'achat, lu en base. */
  scope_type: 'EVENT';
  scope_id: string;
}

const FIELDS = ['other_payment_id', 'amount', 'reason', 'scope_type', 'scope_id'];

const ALREADY_SETTLED = 'Achat déjà rapproché, contre-passé ou passé en perte.';

/** SPEC §11.3 : le refus dit combien d'achats restent et propose les deux issues. */
const othersRemain = (others: number) =>
  `La caisse a un manque et ${others} ${others > 1 ? 'autres achats' : 'autre achat'} du même ` +
  `moyen ${others > 1 ? 'restent' : 'reste'} à justifier : rapprochez-${others > 1 ? 'les' : 'le'}, ou demandez une perte ` +
  'groupée.';

/** Refus de l'exécution : la demande passe FAILED avec ce motif lisible. */
const SQL_FAILURES: Readonly<Record<string, string>> = {
  CL007: OVER_DEBT,
  CL082: 'Achat déjà soldé, ou manque déjà imputé au payeur à la fermeture de la caisse.',
  CL003: 'Grand livre verrouillé : perte impossible.',
  CL004: 'Événement en clôture : perte impossible.',
  CL005: 'Période close : perte impossible.',
};

interface Purchase {
  id: string;
  ledger_id: string;
  event_id: string;
  currency: string;
  amount: string;
  cash_session_id: string;
  other_method: string;
  settled: boolean;
  session_closed: boolean;
  /** Reste qu'une perte peut prendre sur la session fermée ; `null` si elle ne l'est pas. */
  loss_room: string | null;
  now: Date;
}

@Injectable()
export class OtherPaymentLossActions {
  constructor(
    registry: ApprovalActionRegistry,
    private readonly engine: LedgerEngineService,
    private readonly approvals: ApprovalService,
  ) {
    registry.register(this.definition() as ApprovalActionDefinition);
  }

  /** Demande : contrôles avant création ; rien n'est écrit au grand livre. */
  async request(
    client: TxClient,
    actor: TenantActor,
    input: { ledgerId: string; otherPaymentId: string; amount: number; reason: string },
  ): Promise<ApprovalRequestDto> {
    // La portée d'abord : hors portée, aucun état de l'achat ne se devine.
    await loadOtherPaymentLedger(client, actor, input.ledgerId);
    await lockRequest(client, `other-payment-loss:${input.otherPaymentId}`);
    const purchase = await this.purchase(client, input.otherPaymentId);
    if (!purchase || purchase.ledger_id !== input.ledgerId) throw notFound();
    if (purchase.settled) throw conflict(ALREADY_SETTLED);
    if (!purchase.session_closed) throw conflict(SESSION_NOT_CLOSED);
    if (input.amount > Number(purchase.amount))
      throw unprocessable('amount : au plus le montant de l’achat.');
    await this.refuseIfOthersRemain(client, purchase);
    if (input.amount > Number(purchase.loss_room)) throw conflict(ALREADY_CHARGED);
    if (await hasPendingRequest(client, actor.operatorId, 'OTHER_PAYMENT_LOSS', purchase.id))
      throw conflict('Une demande est déjà en attente sur cet achat.');
    if (input.amount > (await transitBalance(client, input.ledgerId))) throw conflict(OVER_DEBT);
    const payload: OtherPaymentLossPayload = {
      other_payment_id: purchase.id,
      amount: input.amount,
      reason: input.reason,
      scope_type: 'EVENT',
      scope_id: purchase.event_id,
    };
    return this.approvals.request(
      client,
      actor.operatorId,
      { action: 'OTHER_PAYMENT_LOSS', targetId: purchase.id, payload },
      { principal: actor.principal, audit: actor.audit },
    );
  }

  /**
   * ADR-427 : dans une caisse en manque, aucune perte simple tant qu'un autre achat reste. Rien à
   * dire si le reste imputable est nul : aucune perte n'est alors possible (`ALREADY_CHARGED`).
   */
  private async refuseIfOthersRemain(client: TxClient, purchase: Purchase): Promise<void> {
    if (Number(purchase.loss_room) <= 0) return;
    const state = await readLossState(client, purchase.cash_session_id, purchase.other_method);
    const others = state?.remainingIds.filter((id) => id !== purchase.id).length ?? 0;
    if (state && state.shortfall > 0 && others > 0) throw conflict(othersRemain(others));
  }

  /** Achat du prestataire (RLS), avec ses trois issues possibles. */
  private async purchase(client: TxClient, id: string): Promise<Purchase | undefined> {
    const { rows } = await client.query<Purchase>(
      `SELECT o.id, o.ledger_id, l.scope_id AS event_id, trim(l.currency) AS currency,
              o.amount::text, o.cash_session_id, o.other_method,
              (o.loss_tx_id IS NOT NULL
               OR EXISTS (SELECT 1 FROM external_statement_line x WHERE x.matched_tx_id = o.tx_id)
               OR EXISTS (SELECT 1 FROM journal_transaction r
                           WHERE r.reverses_id = o.tx_id)) AS settled,
              EXISTS (SELECT 1 FROM cash_session cs
                       WHERE cs.cash_session_id = o.cash_session_id
                         AND cs.status = 'CLOSED') AS session_closed,
              other_payment_loss_room(o.id)::text AS loss_room,
              clock_timestamp() AS now
         FROM other_payment o JOIN ledger l ON l.id = o.ledger_id AND l.scope_type = 'EVENT'
        WHERE o.id = $1`,
      [id],
    );
    return rows[0];
  }

  private definition(): ApprovalActionDefinition<OtherPaymentLossPayload> {
    return {
      action: 'OTHER_PAYMENT_LOSS',
      requiredRole: OTHER_PAYMENT_LOSS_ROLES as readonly StaffRole[],
      scopeOf: (payload) => ({ type: 'EVENT', id: payload.scope_id }),
      validate: validatePayload,
      // Avant `decide` (approuver comme refuser) : le valideur est une AUTRE personne que le
      // demandeur. Un refus laisse la demande PENDING.
      guardDecision: async ({ request, actor }, decision) => {
        if (decision === 'APPROVE' && actor.principal.userId === request.requested_by)
          throw new ProblemException('FORBIDDEN', {
            detail: 'La perte est approuvée par une autre personne que le demandeur.',
          });
      },
      execute: async (client, { request, payload, requestedBy, approvedBy }) => {
        if (request.target_id !== payload.other_payment_id)
          throw new ProblemException('VALIDATION_FAILED', {
            status: 422,
            detail: 'L’achat visé par la demande n’est pas celui de sa charge utile.',
          });
        try {
          // Verrou d'abord (`other-payment-loss-common.ts`), puis tout est relu.
          await client.query(
            'SELECT other_payment_session_lock(cash_session_id) FROM other_payment WHERE id = $1',
            [payload.other_payment_id],
          );
          const purchase = await this.purchase(client, payload.other_payment_id);
          if (!purchase || purchase.event_id !== payload.scope_id)
            throw new ProblemException('VALIDATION_FAILED', {
              status: 422,
              detail: 'La portée de la demande n’est pas l’événement de l’achat.',
            });
          if (purchase.settled) throw conflict(ALREADY_SETTLED);
          if (!purchase.session_closed) throw conflict(SESSION_NOT_CLOSED);
          if (payload.amount > Number(purchase.amount))
            throw conflict('Perte supérieure au montant de l’achat.');
          await this.refuseIfOthersRemain(client, purchase);
          if (payload.amount > Number(purchase.loss_room)) throw conflict(ALREADY_CHARGED);
          const written = await this.engine.execute(client, {
            type: 'ADJUSTMENT',
            source: 'BACKOFFICE',
            // Une perte par demande.
            idempotencyKey: `other-payment-loss:${request.id}`,
            occurredAt: purchase.now,
            ledgerId: purchase.ledger_id,
            eventId: purchase.event_id,
            currency: purchase.currency,
            createdBy: requestedBy,
            approvedBy,
            payload: { kind: 'OTHER_PAYMENT_LOSS', amount: BigInt(payload.amount) },
            metadata: {
              approval_request_id: request.id,
              other_payment_id: purchase.id,
              reason: payload.reason,
            },
          });
          if (!written.transactionId || written.replayed)
            throw new ProblemException('IDEMPOTENCY_KEY_REUSED', {
              detail: 'Cette demande a déjà écrit une perte.',
            });
          await client.query('SELECT record_other_payment_loss($1, $2)', [
            purchase.id,
            written.transactionId,
          ]);
          return {
            result: { transaction_id: written.transactionId, amount: payload.amount },
            executedTxId: written.transactionId,
          };
        } catch (error) {
          throw sqlFailure(error, SQL_FAILURES);
        }
      },
    };
  }
}

/**
 * Corps de la demande : `amount` et `reason`, rien d'autre (ni achat, ni grand livre, ni compte de
 * pertes).
 */
export function parseLossBody(raw: unknown): { amount: number; reason: string } {
  const body = onlyFields(raw, ['amount', 'reason']);
  return { amount: amountOf(body.amount), reason: reasonOf(body.reason) };
}

function validatePayload(raw: unknown): OtherPaymentLossPayload {
  const p = onlyFields(objectOf(raw), FIELDS, 'Champ hors de l’action');
  if (!isUuid(p.other_payment_id) || !isUuid(p.scope_id) || p.scope_type !== 'EVENT')
    throw unprocessable('other_payment_id, scope_type (EVENT) et scope_id attendus.');
  return {
    other_payment_id: p.other_payment_id,
    amount: amountOf(p.amount),
    reason: reasonOf(p.reason),
    scope_type: 'EVENT',
    scope_id: p.scope_id,
  };
}
