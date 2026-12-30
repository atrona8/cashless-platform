// Action à deux personnes `OTHER_PAYMENT_GROUP_LOSS` (mission PE, WP04 ; ADR-427, ADR-477 ;
// SPEC §11.3). FICHIER À FAIRE RELIRE PAR UNE PERSONNE : écriture d'argent à deux. La demande fige
// la liste des achats restants et le montant, lus en base : rien n'est saisi. À l'exécution, dans
// la transaction de l'approbation : verrou de la session, état relu et comparé, `ADJUSTMENT`, puis
// `record_other_payment_group_loss` qui refait tout (CL023, CL082, CL001, deux personnes).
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
  lockSession,
  onlyFields,
  OTHER_PAYMENT_LOSS_ROLES,
  OVER_DEBT,
  readLossState,
  reasonOf,
  SESSION_NOT_CLOSED,
  sqlFailure,
  transitBalance,
  type LossState,
} from './other-payment-loss-common';

const ACTION = 'OTHER_PAYMENT_GROUP_LOSS';
const METHODS = ['WAVE', 'ORANGE_MONEY', 'CARD_TPE', 'BANK_TRANSFER', 'OTHER'];
const NO_SHORTFALL =
  'La caisse n’a pas de manque pour ce moyen : aucune perte groupée, chaque achat se traite seul.';
const TOO_FEW =
  'Une perte groupée couvre au moins deux achats restants : demandez une perte simple.';
const CHANGED =
  'La liste des achats ou le montant a changé depuis la demande : rien n’est écrit, ' +
  'refaites la demande.';

const SQL_FAILURES: Readonly<Record<string, string>> = {
  CL001: 'Écriture de la perte groupée refusée par la base.',
  CL007: OVER_DEBT,
  CL023: 'La demande ne correspond pas, ou les deux personnes ne sont plus habilitées.',
  CL082: CHANGED,
  CL003: 'Grand livre verrouillé : perte impossible.',
  CL004: 'Événement en clôture : perte impossible.',
  CL005: 'Période close : perte impossible.',
};

export interface OtherPaymentGroupLossInput {
  cashSessionId: string;
  otherMethod: string;
  reason: string;
}

export interface OtherPaymentGroupLossPayload {
  cash_session_id: string;
  other_method: string;
  amount: number;
  other_payment_ids: string[];
  reason: string;
  scope_type: 'EVENT';
  scope_id: string;
}

interface Session {
  ledger_id: string;
  event_id: string;
  currency: string;
  closed: boolean;
  now: Date;
}

/** Le plus petit du reste imputable et de la somme des achats restants. */
export const groupAmount = (state: LossState): number =>
  Math.min(state.room ?? 0, state.remainingSum);

@Injectable()
export class OtherPaymentGroupLossActions {
  constructor(
    registry: ApprovalActionRegistry,
    private readonly engine: LedgerEngineService,
    private readonly approvals: ApprovalService,
  ) {
    registry.register(this.definition() as ApprovalActionDefinition);
  }

  /** Demande : liste et montant calculés et figés ; rien n'est écrit au grand livre. */
  async request(
    client: TxClient,
    actor: TenantActor,
    ledgerId: string,
    input: OtherPaymentGroupLossInput,
  ): Promise<ApprovalRequestDto> {
    // La portée d'abord : hors portée, aucun état de la caisse ne se devine.
    await loadOtherPaymentLedger(client, actor, ledgerId);
    const session = await this.session(client, input.cashSessionId);
    if (!session || session.ledger_id !== ledgerId) throw notFound();
    await lockRequest(
      client,
      `other-payment-group-loss:${input.cashSessionId}:${input.otherMethod}`,
    );
    if (!session.closed) throw conflict(SESSION_NOT_CLOSED);
    const state = (await readLossState(client, input.cashSessionId, input.otherMethod))!;
    if (state.shortfall <= 0) throw conflict(NO_SHORTFALL);
    if (state.remainingIds.length < 2) throw conflict(TOO_FEW);
    const amount = groupAmount(state);
    if (amount <= 0) throw conflict(ALREADY_CHARGED);
    const pending = await hasPendingRequest(
      client,
      actor.operatorId,
      ACTION,
      input.cashSessionId,
      input.otherMethod,
    );
    if (pending) throw conflict('Une demande est déjà en attente sur cette caisse et ce moyen.');
    if (amount > (await transitBalance(client, ledgerId))) throw conflict(OVER_DEBT);
    const payload: OtherPaymentGroupLossPayload = {
      cash_session_id: input.cashSessionId,
      other_method: input.otherMethod,
      amount,
      other_payment_ids: state.remainingIds,
      reason: input.reason,
      scope_type: 'EVENT',
      scope_id: session.event_id,
    };
    return this.approvals.request(
      client,
      actor.operatorId,
      { action: ACTION, targetId: input.cashSessionId, payload },
      { principal: actor.principal, audit: actor.audit },
    );
  }

  /** Caisse du prestataire (RLS). */
  private async session(client: TxClient, id: string): Promise<Session | undefined> {
    const { rows } = await client.query<Session>(
      `SELECT s.ledger_id, s.event_id, trim(l.currency) AS currency,
              s.status = 'CLOSED' AS closed, clock_timestamp() AS now
         FROM cash_session s JOIN ledger l ON l.id = s.ledger_id
        WHERE s.cash_session_id = $1`,
      [id],
    );
    return rows[0];
  }

  private definition(): ApprovalActionDefinition<OtherPaymentGroupLossPayload> {
    return {
      action: 'OTHER_PAYMENT_GROUP_LOSS',
      requiredRole: OTHER_PAYMENT_LOSS_ROLES as readonly StaffRole[],
      scopeOf: (payload) => ({ type: 'EVENT', id: payload.scope_id }),
      validate: validatePayload,
      guardDecision: async ({ request, actor }, decision) => {
        if (decision === 'APPROVE' && actor.principal.userId === request.requested_by)
          throw new ProblemException('FORBIDDEN', {
            detail: 'La perte est approuvée par une autre personne que le demandeur.',
          });
      },
      execute: async (client, { request, payload, requestedBy, approvedBy }) => {
        if (request.target_id !== payload.cash_session_id)
          throw unprocessable('La caisse visée par la demande n’est pas celle de sa charge utile.');
        try {
          // Verrou d'abord (`other-payment-loss-common.ts`), puis tout est relu.
          await lockSession(client, payload.cash_session_id);
          const session = await this.session(client, payload.cash_session_id);
          if (!session || session.event_id !== payload.scope_id)
            throw unprocessable('La portée de la demande n’est pas l’événement de la caisse.');
          const state = (await readLossState(
            client,
            payload.cash_session_id,
            payload.other_method,
          ))!;
          if (
            state.shortfall <= 0 ||
            groupAmount(state) !== payload.amount ||
            state.remainingIds.join() !== payload.other_payment_ids.join()
          )
            throw conflict(CHANGED);
          const written = await this.engine.execute(client, {
            type: 'ADJUSTMENT',
            source: 'BACKOFFICE',
            idempotencyKey: `other-payment-group-loss:${request.id}`,
            occurredAt: session.now,
            ledgerId: session.ledger_id,
            eventId: session.event_id,
            currency: session.currency,
            createdBy: requestedBy,
            approvedBy,
            payload: { kind: 'OTHER_PAYMENT_LOSS', amount: BigInt(payload.amount) },
            metadata: {
              approval_request_id: request.id,
              cash_session_id: payload.cash_session_id,
              reason: payload.reason,
            },
          });
          if (!written.transactionId || written.replayed)
            throw new ProblemException('IDEMPOTENCY_KEY_REUSED', {
              detail: 'Cette demande a déjà écrit une perte.',
            });
          await client.query('SELECT record_other_payment_group_loss($1, $2)', [
            request.id,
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

/** Corps de la demande : ni montant ni liste d'achats, le serveur les calcule. */
export function parseGroupLossBody(raw: unknown): OtherPaymentGroupLossInput {
  const body = onlyFields(raw, ['cash_session_id', 'other_method', 'reason']);
  if (!isUuid(body.cash_session_id)) throw unprocessable('cash_session_id : identifiant attendu.');
  if (typeof body.other_method !== 'string' || !METHODS.includes(body.other_method))
    throw unprocessable(`other_method : ${METHODS.join(', ')}.`);
  return {
    cashSessionId: body.cash_session_id.toLowerCase(),
    otherMethod: body.other_method,
    reason: reasonOf(body.reason),
  };
}

function validatePayload(raw: unknown): OtherPaymentGroupLossPayload {
  const p = onlyFields(
    raw,
    [
      'cash_session_id',
      'other_method',
      'amount',
      'other_payment_ids',
      'reason',
      'scope_type',
      'scope_id',
    ],
    'Champ hors de l’action',
  );
  const ids = p.other_payment_ids;
  if (
    !isUuid(p.cash_session_id) ||
    !isUuid(p.scope_id) ||
    p.scope_type !== 'EVENT' ||
    typeof p.other_method !== 'string' ||
    !METHODS.includes(p.other_method) ||
    !Array.isArray(ids) ||
    ids.length < 2 ||
    !ids.every((id) => isUuid(id))
  )
    throw unprocessable('Demande de perte groupée illisible.');
  return {
    cash_session_id: p.cash_session_id,
    other_method: p.other_method,
    amount: amountOf(p.amount),
    other_payment_ids: ids as string[],
    reason: reasonOf(p.reason),
    scope_type: 'EVENT',
    scope_id: p.scope_id,
  };
}
