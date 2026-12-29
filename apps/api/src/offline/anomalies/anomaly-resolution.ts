// Résolution d'une anomalie (mission AL, lot WP07 ; ADR-433, SPEC §3.4, §9.6, §12.1) : lecture du
// calcul de la base et enregistrement. La base décide seule du montant, de la partie débitée et des
// lignes (migration 0154) ; ce fichier les traduit pour le moteur d'écritures, sans rien
// recalculer. Les routes sont à WP08.
import type { TxClient } from '../../db/tenant-tx';
import type { AccountRef, Line } from '../../ledger/types';

export type ResolutionForm = 'SHORTFALL' | 'LATE_SALE' | 'INDEMNITY';
export type ResolutionType = 'ANOMALY_RESOLUTION' | 'ADJUSTMENT';

export interface ResolutionPlan {
  form: ResolutionForm;
  /** Type de l'écriture, et action de la demande à deux personnes. */
  type: ResolutionType;
  debitedParty: 'OPERATOR' | 'ORGANIZER' | 'MERCHANT';
  amount: bigint;
  /** Part prélevée sur le portefeuille (vente tardive seulement). */
  walletDebit: bigint;
  ledgerId: string;
  eventId: string;
  currency: string;
  idempotencyKey: string;
  /** Heure de la vente (vente tardive seulement). */
  occurredAt: Date | null;
  /** Vide : la perte reste au commerçant, rien n'est écrit. */
  lines: Line[];
}

interface PlanRow {
  form: ResolutionForm;
  type: ResolutionType;
  debited_party: ResolutionPlan['debitedParty'];
  amount: string;
  wallet_debit: string;
  ledger_id: string;
  event_id: string;
  currency: string;
  idempotency_key: string;
  occurred_at: string | null;
  lines: Array<{
    amount: string;
    purpose: string;
    owner_party_id?: string;
    wallet_id?: string;
    participation_id?: string;
    fee_rule_id?: string;
  }>;
}

function account(line: PlanRow['lines'][number]): AccountRef {
  return {
    purpose: line.purpose,
    ...(line.wallet_id
      ? { walletId: line.wallet_id }
      : line.participation_id
        ? { participationId: line.participation_id }
        : line.owner_party_id
          ? { ownerPartyId: line.owner_party_id }
          : {}),
  };
}

/**
 * Ce que la résolution écrirait. `lock` : dans la transaction qui va écrire, les soldes touchés
 * restent verrouillés jusqu'à sa fin (à appeler AVANT le moteur). Refus de la base : `CL001`,
 * `CL003`, `CL066`, `CL068`.
 */
export async function readResolutionPlan(
  client: TxClient,
  anomalyId: string,
  options: { softwareFault?: boolean; lock?: boolean } = {},
): Promise<ResolutionPlan> {
  const { rows } = await client.query<{ plan: PlanRow }>(
    'SELECT anomaly_resolution_plan($1, $2, $3) AS plan',
    [anomalyId, options.softwareFault ?? false, options.lock ?? false],
  );
  const plan = rows[0]!.plan;
  return {
    form: plan.form,
    type: plan.type,
    debitedParty: plan.debited_party,
    amount: BigInt(plan.amount),
    walletDebit: BigInt(plan.wallet_debit),
    ledgerId: plan.ledger_id,
    eventId: plan.event_id,
    currency: plan.currency,
    idempotencyKey: plan.idempotency_key,
    occurredAt: plan.occurred_at === null ? null : new Date(plan.occurred_at),
    lines: plan.lines.map((line) => ({
      account: account(line),
      amount: BigInt(line.amount),
      ...(line.fee_rule_id ? { feeRuleId: line.fee_rule_id } : {}),
    })),
  };
}

/**
 * Ferme l'anomalie, dans la transaction de l'écriture (`transactionId` nul quand le plan n'a
 * aucune ligne). Refus de la base : `CL023` (demande), `CL068` (déjà résolue), `CL001` (écriture
 * différente du calcul).
 */
export async function recordResolution(
  client: TxClient,
  anomalyId: string,
  approvalRequestId: string,
  transactionId: string | null,
): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    'SELECT record_anomaly_resolution($1, $2, $3) AS id',
    [anomalyId, approvalRequestId, transactionId],
  );
  return rows[0]!.id;
}
