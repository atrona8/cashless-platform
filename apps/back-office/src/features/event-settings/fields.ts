// Définition des onglets et des champs (clés de `EventUpdate` uniquement, aucune clé inventée).
import type { OperatorKey, OrganizerKey } from './diff';

export type Kind = 'text' | 'datetime' | 'uuid' | 'int' | 'select' | 'modes';

export interface FieldDef {
  key: OrganizerKey | OperatorKey;
  kind: Kind;
  /** Clé de l'organisateur : éditable (sauf verrou). Sinon lecture seule. */
  organizer: boolean;
  nullable?: boolean;
  /** Clé résolue du plafond du prestataire, affiché sous le champ (l'API refuse au-delà). */
  cap?: string;
  options?: readonly string[];
}

const ro = (key: OperatorKey): FieldDef => ({ key, kind: 'int', organizer: false });

export const TABS: ReadonlyArray<{ key: string; fields: readonly FieldDef[] }> = [
  {
    key: 'general',
    fields: [
      { key: 'name', kind: 'text', organizer: true },
      { key: 'starts_at', kind: 'datetime', organizer: true, nullable: true },
      { key: 'ends_at', kind: 'datetime', organizer: true, nullable: true },
      { key: 'jurisdiction_id', kind: 'uuid', organizer: true },
      { key: 'contract_id', kind: 'uuid', organizer: true, nullable: true },
    ],
  },
  {
    key: 'identity',
    fields: [
      {
        key: 'lost_media_policy',
        kind: 'select',
        organizer: true,
        options: ['END_OF_LIFE', 'REACTIVATE'],
      },
    ],
  },
  {
    key: 'money',
    fields: [
      {
        key: 'funds_holder',
        kind: 'select',
        organizer: true,
        options: ['ORGANIZER', 'OPERATOR', 'THIRD_PARTY'],
      },
      { key: 'funds_holder_party_id', kind: 'uuid', organizer: true, nullable: true },
      { key: 'deposit_cash_return_single_max', kind: 'int', organizer: true },
      {
        key: 'other_payment_proof_threshold',
        kind: 'int',
        organizer: true,
        cap: 'other_payment_proof_threshold_cap',
      },
      {
        key: 'other_payment_supervisor_threshold',
        kind: 'int',
        organizer: true,
        cap: 'other_payment_supervisor_threshold_cap',
      },
      { key: 'reversal_window_minutes', kind: 'int', organizer: true },
    ],
  },
  {
    key: 'sync',
    fields: [
      ro('tap_replay_window_seconds'),
      ro('sync_deadline_hours'),
      ro('online_connect_timeout_ms'),
      ro('online_total_timeout_ms'),
      ro('online_retries'),
      ro('pending_sync_seconds'),
      ro('reconcile_sync_seconds'),
      ro('heartbeat_seconds'),
      ro('local_retention_days'),
    ],
  },
  {
    key: 'app',
    fields: [
      {
        key: 'identity_mode',
        kind: 'select',
        organizer: true,
        options: ['ANONYMOUS_ALLOWED', 'ACCOUNT_REQUIRED'],
      },
      {
        key: 'activation_modes',
        kind: 'modes',
        organizer: true,
        options: ['DESK', 'SELF_APP', 'FIRST_TOPUP'],
      },
      ro('card_topup_daily_max_per_card'),
      ro('card_alert_cards_per_wallet'),
    ],
  },
];

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
