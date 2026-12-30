// Action à deux personnes `OTHER_PAYMENT_LOSS_CANCELLATION` (mission PE, WP04 ; ADR-427, ADR-477 ;
// SPEC §11.3). FICHIER À FAIRE RELIRE PAR UNE PERSONNE : écriture d'argent à deux. Dans la
// transaction de l'approbation : verrou de la session, `begin_…` (preuve ouverte, statut de
// l'événement, deux personnes), `REVERSAL` source `BACKOFFICE` sur l'événement de la perte, puis
// `finish_…` ; la base juge l'ensemble au COMMIT.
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
  amountOf,
  conflict,
  hasPendingRequest,
  lockRequest,
  lockSession,
  onlyFields,
  OTHER_PAYMENT_LOSS_ROLES,
  reasonOf,
  sqlFailure,
} from './other-payment-loss-common';

const ACTION = 'OTHER_PAYMENT_LOSS_CANCELLATION';
const ALREADY_CANCELLED = 'Cette perte est déjà annulée.';
const WRONG_STATUS = 'Annulation impossible : l’événement n’est ni en cours ni en rapprochement.';

const SQL_FAILURES: Readonly<Record<string, string>> = {
  CL001: 'Annulation de la perte refusée par la base.',
  CL023: 'La demande ne correspond pas, ou les deux personnes ne sont plus habilitées.',
  CL035: ALREADY_CANCELLED,
  CL004: WRONG_STATUS,
  CL003: 'Grand livre verrouillé : annulation impossible.',
  CL005: 'Période close : annulation impossible.',
};

export interface OtherPaymentLossCancellationPayload {
  loss_transaction_id: string;
  amount: number;
  reason: string;
  scope_type: 'EVENT';
  scope_id: string;
}

interface Loss {
  id: string;
  ledger_id: string;
  event_id: string;
  event_status: string;
  currency: string;
  /** Somme des lignes sur les comptes de pertes. */
  amount: string;
  cash_session_id: string | null;
  cancelled: boolean;
  now: Date;
}

@Injectable()
export class OtherPaymentLossCancellationActions {
  constructor(
    registry: ApprovalActionRegistry,
    private readonly engine: LedgerEngineService,
    private readonly approvals: ApprovalService,
  ) {
    registry.register(this.definition() as ApprovalActionDefinition);
  }

  async request(
    client: TxClient,
    actor: TenantActor,
    input: { ledgerId: string; lossTransactionId: string; reason: string },
  ): Promise<ApprovalRequestDto> {
    // La portée d'abord : hors portée, aucun état de la perte ne se devine.
    await loadOtherPaymentLedger(client, actor, input.ledgerId);
    await lockRequest(client, `other-payment-loss-cancellation:${input.lossTransactionId}`);
    const loss = await this.loss(client, input.lossTransactionId);
    // Une écriture qu'aucun achat ni aucune annulation ne désigne n'est pas une perte « Autre ».
    if (!loss || loss.ledger_id !== input.ledgerId) throw notFound();
    if (loss.cancelled) throw conflict(ALREADY_CANCELLED);
    if (loss.event_status !== 'LIVE' && loss.event_status !== 'RECONCILING')
      throw conflict(WRONG_STATUS);
    if (await hasPendingRequest(client, actor.operatorId, ACTION, loss.id))
      throw conflict('Une demande d’annulation est déjà en attente sur cette perte.');
    const payload: OtherPaymentLossCancellationPayload = {
      loss_transaction_id: loss.id,
      amount: Number(loss.amount),
      reason: input.reason,
      scope_type: 'EVENT',
      scope_id: loss.event_id,
    };
    return this.approvals.request(
      client,
      actor.operatorId,
      { action: ACTION, targetId: loss.id, payload },
      { principal: actor.principal, audit: actor.audit },
    );
  }

  /** Perte « Autre » du prestataire (RLS) : en vigueur, ou déjà annulée. */
  private async loss(client: TxClient, id: string): Promise<Loss | undefined> {
    const { rows } = await client.query<Loss>(
      `SELECT t.id, t.ledger_id, t.event_id, e.status::text AS event_status,
              trim(l.currency) AS currency,
              (SELECT coalesce(sum(p.amount), 0) FROM posting p
                 JOIN account a ON a.id = p.account_id
                WHERE p.transaction_id = t.id
                  AND a.code IN ('L-OPE-PERTES', 'L-ORG-PERTES'))::text AS amount,
              coalesce(o.cash_session_id, k.cash_session_id) AS cash_session_id,
              k.id IS NOT NULL AS cancelled, clock_timestamp() AS now
         FROM journal_transaction t
         JOIN ledger l ON l.id = t.ledger_id
         JOIN event e ON e.id = t.event_id
         LEFT JOIN other_payment_loss_cancellation k ON k.loss_tx_id = t.id
         LEFT JOIN LATERAL (SELECT x.cash_session_id FROM other_payment x
                             WHERE x.loss_tx_id = t.id LIMIT 1) o ON true
        WHERE t.id = $1`,
      [id],
    );
    return rows[0]?.cash_session_id ? rows[0] : undefined;
  }

  private definition(): ApprovalActionDefinition<OtherPaymentLossCancellationPayload> {
    return {
      action: 'OTHER_PAYMENT_LOSS_CANCELLATION',
      requiredRole: OTHER_PAYMENT_LOSS_ROLES as readonly StaffRole[],
      scopeOf: (payload) => ({ type: 'EVENT', id: payload.scope_id }),
      validate: validatePayload,
      guardDecision: async ({ request, actor }, decision) => {
        if (decision === 'APPROVE' && actor.principal.userId === request.requested_by)
          throw new ProblemException('FORBIDDEN', {
            detail: 'L’annulation est approuvée par une autre personne que le demandeur.',
          });
      },
      execute: async (client, { request, payload, requestedBy, approvedBy }) => {
        if (request.target_id !== payload.loss_transaction_id)
          throw unprocessable('La perte visée par la demande n’est pas celle de sa charge utile.');
        try {
          const found = await this.loss(client, payload.loss_transaction_id);
          if (!found || found.event_id !== payload.scope_id)
            throw unprocessable('La portée de la demande n’est pas l’événement de la perte.');
          // Verrou d'abord (`other-payment-loss-common.ts`) : avant la preuve et l'écriture.
          await lockSession(client, found.cash_session_id!);
          const { rows } = await client.query<{ id: string }>(
            'SELECT begin_other_payment_loss_cancellation($1) AS id',
            [request.id],
          );
          const cancellationId = rows[0]!.id;
          const written = await this.engine.execute(client, {
            type: 'REVERSAL',
            source: 'BACKOFFICE',
            idempotencyKey: `other-payment-loss-cancellation:${cancellationId}`,
            occurredAt: found.now,
            ledgerId: found.ledger_id,
            // L'événement de la perte : sinon la base refuse (CL001).
            eventId: found.event_id,
            currency: found.currency,
            reversesId: found.id,
            createdBy: requestedBy,
            approvedBy,
            payload: {},
            metadata: { approval_request_id: request.id, reason: payload.reason },
          });
          if (!written.transactionId || written.replayed)
            throw new ProblemException('IDEMPOTENCY_KEY_REUSED', {
              detail: 'Cette demande a déjà annulé une perte.',
            });
          await client.query('SELECT finish_other_payment_loss_cancellation($1, $2)', [
            cancellationId,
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

export function parseCancellationBody(raw: unknown): { reason: string } {
  return { reason: reasonOf(onlyFields(raw, ['reason']).reason) };
}

function validatePayload(raw: unknown): OtherPaymentLossCancellationPayload {
  const p = onlyFields(
    raw,
    ['loss_transaction_id', 'amount', 'reason', 'scope_type', 'scope_id'],
    'Champ hors de l’action',
  );
  if (!isUuid(p.loss_transaction_id) || !isUuid(p.scope_id) || p.scope_type !== 'EVENT')
    throw unprocessable('loss_transaction_id, scope_type (EVENT) et scope_id attendus.');
  return {
    loss_transaction_id: p.loss_transaction_id,
    amount: amountOf(p.amount),
    reason: reasonOf(p.reason),
    scope_type: 'EVENT',
    scope_id: p.scope_id,
  };
}
