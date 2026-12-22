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
  'deposit_cash_return_single_max',
  'other_payment_proof_threshold',
  'other_payment_supervisor_threshold',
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
const OPERATOR_SET: ReadonlySet<string> = new Set(OPERATOR_KEYS);

/** Rôle dont on règle les clés : un envoi ne porte jamais les clés de deux rôles. */
export type SettingsRole = 'ORGANIZER' | 'OPERATOR';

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

/** Clés d'un rôle (jamais `status`). */
export function keysOf(role: SettingsRole): readonly string[] {
  return role === 'ORGANIZER' ? ORGANIZER_KEYS : OPERATOR_KEYS;
}

/**
 * Corps de `updateEvent` : valeurs modifiées, limitées aux clés du rôle (donc sans `status` et sans clé de
 * l'autre rôle). Par défaut le rôle de l'organisateur.
 */
export function updateBody(
  initial: Values,
  current: Values,
  role: SettingsRole = 'ORGANIZER',
): Values {
  const changed = changedFields(initial, current);
  const set = role === 'ORGANIZER' ? ORGANIZER_SET : OPERATOR_SET;
  const out: Values = {};
  for (const key of Object.keys(changed)) if (set.has(key)) out[key] = changed[key];
  return out;
}
