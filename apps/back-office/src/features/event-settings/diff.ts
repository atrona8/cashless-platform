// Réglages d'un événement : répartition des clés de `EventUpdate` par rôle (interfaces.md §3 bis) et calcul des
// seules valeurs modifiées. Fonctions pures. Un envoi ne porte jamais que des clés de l'organisateur, et jamais
// `status` (le statut ne change que par `transitionEventStatus`).

/** Clés de `ORGANIZER_ADMIN` (description de `EventUpdate` dans le contrat). */
export const ORGANIZER_KEYS = [
  'name',
  'starts_at',
  'ends_at',
  'jurisdiction_id',
  'contract_id',
  'funds_holder',
  'funds_holder_party_id',
  'identity_mode',
  'activation_modes',
  'lost_media_policy',
  'cash_refund_single_max',
  'reversal_window_minutes',
] as const;
export type OrganizerKey = (typeof ORGANIZER_KEYS)[number];

/** Clés de `OPERATOR_ADMIN` : toutes les autres de `EventUpdate`. Lecture seule ici. */
export const OPERATOR_KEYS = [
  'tap_replay_window_seconds',
  'sync_deadline_hours',
  'card_topup_daily_max_per_card',
  'card_alert_cards_per_wallet',
  'online_connect_timeout_ms',
  'online_total_timeout_ms',
  'online_retries',
  'pending_sync_seconds',
  'reconcile_sync_seconds',
  'heartbeat_seconds',
  'local_retention_days',
] as const;
export type OperatorKey = (typeof OPERATOR_KEYS)[number];

export type Values = Record<string, unknown>;

const ORGANIZER_SET: ReadonlySet<string> = new Set(ORGANIZER_KEYS);

function same(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    const x = [...a].map(String).sort();
    const y = [...b].map(String).sort();
    return x.length === y.length && x.every((v, i) => v === y[i]);
  }
  return a === b;
}

/** Champs de `current` dont la valeur diffère de `initial` (jamais l'objet entier). */
export function changedFields(initial: Values, current: Values): Values {
  const out: Values = {};
  for (const key of Object.keys(current)) {
    if (!same(initial[key], current[key])) out[key] = current[key];
  }
  return out;
}

/** Corps de `updateEvent` : valeurs modifiées, limitées aux clés de l'organisateur (donc sans `status`). */
export function updateBody(initial: Values, current: Values): Values {
  const changed = changedFields(initial, current);
  const out: Values = {};
  for (const key of Object.keys(changed)) if (ORGANIZER_SET.has(key)) out[key] = changed[key];
  return out;
}
