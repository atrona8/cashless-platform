// Actions à deux personnes `ANOMALY_RESOLUTION` (manque hors ligne) et `ADJUSTMENT` (vente arrivée
// trop tard, indemnisation d'un commerçant) ; mission AL, lot WP08 ; FR-003, FR-004 ; ADR-433.
// A FAIRE RELIRE PAR UNE PERSONNE (argent, débit de portefeuille, deux personnes).
//
// Demandeur ET valideur sont `OPERATOR_ADMIN` du prestataire, distincts (service d'approbation,
// `guardDecision` ET base), reconnectés depuis moins de 300 secondes. Personne ne saisit de montant :
// la base le calcule (`anomaly_resolution_plan`). La demande n'écrit rien. À l'exécution, dans la
// transaction de l'approbation, le plan est relu SOUS VERROU : s'il ne donne plus ce que le valideur
// a lu, la demande passe `FAILED` ; sinon le moteur écrit et `record_anomaly_resolution` refait les
// bornes et ferme l'anomalie.
import { Injectable } from '@nestjs/common';
import {
  ApprovalActionRegistry,
  type ApprovalActionDefinition,
} from '../../approval/action-registry';
import type { ApprovalRequestDto } from '../../approval/approval.mapper';
import { ApprovalService, type ApprovalActor } from '../../approval/approval.service';
import type { TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import { isRecentAuthTime } from '../../identity/recent-auth.guard';
import { LedgerEngineService } from '../../ledger/ledger-engine.service';
import {
  readResolutionPlan,
  recordResolution,
  type ResolutionPlan,
  type ResolutionType,
} from '../../offline/anomalies/anomaly-resolution';
import { isUuid, notFound, unprocessable } from '../../organization/platform/platform.dto';
import { debitsOf, type ResolutionDebit } from './anomaly-resolution-debits';
import { refusal } from './anomaly-resolution-refusal';

/** Seul rôle qui demande et approuve : celui du contrat, jamais un autre. */
export const ANOMALY_RESOLUTION_ROLES = ['OPERATOR_ADMIN'] as const;
export const RESOLUTION_REASON_MAX = 500;

/** Types d'anomalie résolubles et action de la demande (ADR-433) ; liste fermée. */
export const RESOLUTION_ACTIONS: Readonly<Record<string, ResolutionType>> = {
  OFFLINE_SHORTFALL: 'ANOMALY_RESOLUTION',
  LATE_OFFLINE_SYNC: 'ADJUSTMENT',
  NON_COMPLIANT_OPERATION: 'ADJUSTMENT',
};

export interface AnomalyResolutionInput {
  reason: string;
  softwareFault: boolean;
}

export interface AnomalyResolutionPayload {
  anomaly_id: string;
  reason: string;
  software_fault: boolean;
  /** Ce que le valideur lit ; comparé au plan relu à l'exécution. */
  amount: number;
  debits: ResolutionDebit[];
  scope_type: 'OPERATOR';
  scope_id: string;
}

const CHANGED =
  'Le montant ou les parties débitées ont changé depuis la demande : rien n’est écrit, ' +
  'refaites la demande.';

const conflict = (detail: string) => new ProblemException('CONFLICT_STATE', { detail });

const debitsFor = (plan: ResolutionPlan) =>
  debitsOf(plan.form, plan.debitedParty, plan.amount, plan.walletDebit);

const canonical = (amount: unknown, debits: ResolutionDebit[]) =>
  JSON.stringify([amount, debits.map((d) => [d.party, d.amount])]);

@Injectable()
export class AnomalyResolutionActions {
  constructor(
    registry: ApprovalActionRegistry,
    private readonly engine: LedgerEngineService,
    private readonly approvals: ApprovalService,
  ) {
    for (const definition of this.definitions())
      registry.register(definition as ApprovalActionDefinition);
  }

  /** Demande : anomalie du prestataire, ouverte, d'un type admis. Rien n'est écrit. */
  async request(
    client: TxClient,
    operatorId: string,
    anomalyId: string,
    input: AnomalyResolutionInput,
    actor: ApprovalActor,
  ): Promise<ApprovalRequestDto> {
    // Deux demandes simultanées sur la même anomalie : la seconde attend et voit la première.
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
      `anomaly-resolution-request:${anomalyId}`,
    ]);
    const { rows } = await client.query<{ kind: string; status: string }>(
      'SELECT kind, status FROM anomaly WHERE id = $1 AND operator_id = $2',
      [anomalyId, operatorId],
    );
    const anomaly = rows[0];
    if (!anomaly) throw notFound();
    if (anomaly.status !== 'OPEN') throw conflict('Anomalie déjà traitée.');
    const action = RESOLUTION_ACTIONS[anomaly.kind];
    if (!action) throw unprocessable('Ce type d’anomalie ne se résout pas par une écriture.');
    if (input.softwareFault && anomaly.kind !== 'NON_COMPLIANT_OPERATION')
      throw unprocessable('software_fault : seulement pour l’indemnisation d’un commerçant.');
    const pending = await client.query(
      `SELECT 1 FROM approval_request
        WHERE operator_id = $1 AND target_id = $2 AND action = $3
          AND status = 'PENDING' AND expires_at >= clock_timestamp()`,
      [operatorId, anomalyId, action],
    );
    if (pending.rowCount) throw conflict('Une demande est déjà en attente sur cette anomalie.');

    let plan: ResolutionPlan;
    try {
      plan = await readResolutionPlan(client, anomalyId, { softwareFault: input.softwareFault });
    } catch (error) {
      throw refusal(error);
    }
    const payload: AnomalyResolutionPayload = {
      anomaly_id: anomalyId.toLowerCase(),
      reason: input.reason,
      software_fault: input.softwareFault,
      amount: Number(plan.amount),
      debits: debitsFor(plan),
      scope_type: 'OPERATOR',
      scope_id: operatorId,
    };
    return this.approvals.request(
      client,
      operatorId,
      { action, targetId: payload.anomaly_id, payload },
      actor,
    );
  }

  private definitions(): ApprovalActionDefinition<AnomalyResolutionPayload>[] {
    const shared = {
      scopeOf: (payload: AnomalyResolutionPayload) => ({
        type: 'OPERATOR' as const,
        id: payload.scope_id,
      }),
      validate: validatePayload,
      // Avant `decide` : un refus laisse la demande PENDING.
      guardDecision: async (
        { request, actor }: Parameters<NonNullable<ApprovalActionDefinition['guardDecision']>>[0],
        decision: 'APPROVE' | 'REJECT',
      ) => {
        if (!isRecentAuthTime(actor.principal.authTime, Date.now()))
          throw new ProblemException('REAUTH_REQUIRED', { status: 401 });
        if (decision === 'APPROVE' && actor.principal.userId === request.requested_by)
          throw new ProblemException('FORBIDDEN', {
            detail: 'La résolution est approuvée par une autre personne que le demandeur.',
          });
      },
      execute: this.execute.bind(this),
    };
    // Une action et son rôle par ligne : le test de dérive du back-office les lit ainsi.
    return [
      {
        action: 'ANOMALY_RESOLUTION',
        requiredRole: 'OPERATOR_ADMIN',
        ...shared,
      },
      {
        action: 'ADJUSTMENT',
        requiredRole: 'OPERATOR_ADMIN',
        ...shared,
      },
    ];
  }

  private async execute(
    client: TxClient,
    {
      request,
      payload,
      requestedBy,
      approvedBy,
    }: Parameters<ApprovalActionDefinition<AnomalyResolutionPayload>['execute']>[1],
  ) {
    if (request.target_id !== payload.anomaly_id)
      throw unprocessable('L’anomalie visée par la demande n’est pas celle de sa charge utile.');
    try {
      // Sous verrou : terminal, bracelet puis soldes, tenus jusqu'à la fin de la transaction.
      const plan = await readResolutionPlan(client, payload.anomaly_id, {
        softwareFault: payload.software_fault,
        lock: true,
      });
      if (plan.type !== request.action)
        throw unprocessable('L’action de la demande n’est pas celle de ce type d’anomalie.');
      const debits = debitsFor(plan);
      if (canonical(Number(plan.amount), debits) !== canonical(payload.amount, payload.debits))
        throw conflict(CHANGED);

      let transactionId: string | null = null;
      // Aucune ligne : perte au commerçant, l'anomalie est close avec la décision.
      if (plan.lines.length > 0) {
        const { rows } = await client.query<{ now: Date }>('SELECT clock_timestamp() AS now');
        const written = await this.engine.execute(client, {
          type: plan.type,
          source: 'BACKOFFICE',
          idempotencyKey: plan.idempotencyKey,
          occurredAt: plan.occurredAt ?? rows[0]!.now,
          ledgerId: plan.ledgerId,
          eventId: plan.eventId,
          currency: plan.currency,
          createdBy: requestedBy,
          approvedBy,
          payload:
            plan.type === 'ANOMALY_RESOLUTION' ? { amount: plan.amount } : { lines: plan.lines },
          metadata: {
            anomaly_id: payload.anomaly_id,
            approval_request_id: request.id,
            reason: payload.reason,
          },
        });
        if (!written.transactionId || written.replayed)
          throw conflict('Cette anomalie a déjà une écriture de résolution.');
        transactionId = written.transactionId;
      }
      await recordResolution(client, payload.anomaly_id, request.id, transactionId);
      return {
        result: { transaction_id: transactionId, amount: payload.amount, debits },
        ...(transactionId ? { executedTxId: transactionId } : {}),
      };
    } catch (error) {
      throw refusal(error);
    }
  }
}

/** Charge figée par la demande ; aucune autre route ne la compose. */
function validatePayload(raw: unknown): AnomalyResolutionPayload {
  const p = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const debits = p.debits;
  if (
    !isUuid(p.anomaly_id) ||
    !isUuid(p.scope_id) ||
    p.scope_type !== 'OPERATOR' ||
    typeof p.reason !== 'string' ||
    typeof p.software_fault !== 'boolean' ||
    typeof p.amount !== 'number' ||
    !Number.isSafeInteger(p.amount) ||
    !Array.isArray(debits)
  )
    throw unprocessable('Demande de résolution illisible.');
  return p as unknown as AnomalyResolutionPayload;
}
