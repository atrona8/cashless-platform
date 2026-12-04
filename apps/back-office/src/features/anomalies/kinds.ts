import type { components } from '@cashless/contracts';

export type Anomaly = components['schemas']['Anomaly'];
export type AnomalyKind = Anomaly['kind'];

/** Exhaustif par construction : le compilateur refuse un type du contrat oublié. */
const KINDS: Record<AnomalyKind, true> = {
  OFFLINE_SHORTFALL: true,
  COUNTER_DUPLICATE: true,
  COUNTER_TIME_INVERSION: true,
  UID_MISMATCH: true,
  RETIRED_IDENTITY: true,
  SEQ_GAP: true,
  CHAIN_BROKEN: true,
  CLOCK_SKEW: true,
  VOID_CONFLICT: true,
  ONLINE_CONFIRMED_MISSING: true,
  IDEMPOTENCY_CONFLICT: true,
  NON_COMPLIANT_OPERATION: true,
  PERIOD_CLOSED_OPERATION: true,
  LATE_OFFLINE_SYNC: true,
  SIGNATURE_MISMATCH: true,
  CASH_DIFF: true,
  PSP_MISMATCH: true,
  PSP_TOPUP_OVER_LIMIT: true,
  EDGE_REPLAY_FAILED: true,
  CARD_VELOCITY: true,
  PSP_TOPUP_NOT_CREDITED: true,
  ISSUANCE_COVERAGE_GAP: true,
};

export const ANOMALY_KINDS = Object.keys(KINDS) as AnomalyKind[];

/** Clé de message du type, ou `undefined` pour un type inconnu de l'écran (la clé brute est alors affichée). */
export function kindMessageKey(kind: string, known: Record<string, string>): string | undefined {
  const key = `kind.${kind}`;
  return key in known ? key : undefined;
}
