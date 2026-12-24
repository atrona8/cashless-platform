// Copie typée du catalogue des réglages de l'API (`apps/api/src/configuration/settings-catalog.ts`, R-05) : le
// contrat n'expose pas le catalogue. Le test `test/server/config/settings-catalog.test.ts` la compare champ par champ
// à la source ; toute différence (clé, niveau, type, borne, défaut, plafond) le fait échouer. Ne se modifie qu'avec
// la source. Les libellés et les aides sont des clés de `messages.*.json` : `setting.<clé>.label` et `.help`.

export type CatalogLevel = 'PLATFORM' | 'OPERATOR' | 'ORGANIZER' | 'EVENT' | 'PARTICIPATION';

export type CatalogType =
  | { kind: 'enum'; values: readonly string[] }
  | { kind: 'enumSet'; values: readonly string[] }
  | { kind: 'int'; min: number; max: number }
  | { kind: 'amount' }
  | { kind: 'boolean' };

export interface CatalogEntry {
  key: string;
  levels: readonly CatalogLevel[];
  type: CatalogType;
  setBy: 'OPERATOR_ADMIN' | 'ORGANIZER_ADMIN' | 'MERCHANT_ADMIN';
  default?: unknown;
  cappedBy?: string;
}

const ev: readonly CatalogLevel[] = ['EVENT'];
const entry = (
  key: string,
  levels: readonly CatalogLevel[],
  type: CatalogType,
  setBy: CatalogEntry['setBy'],
  rest: { default?: unknown; cappedBy?: string } = {},
): CatalogEntry => ({ key, levels, type, setBy, ...rest });
const int = (min: number, max: number): CatalogType => ({ kind: 'int', min, max });
const oneOf = (...values: string[]): CatalogType => ({ kind: 'enum', values });
const amount: CatalogType = { kind: 'amount' };
const ORG = 'ORGANIZER_ADMIN' as const;
const OPE = 'OPERATOR_ADMIN' as const;

/** Clés de la configuration résolue (cascade), dans l'ordre de la source. */
export const SETTINGS_CATALOG: readonly CatalogEntry[] = [
  entry('identity_mode', ev, oneOf('ANONYMOUS_ALLOWED', 'ACCOUNT_REQUIRED'), ORG, {
    default: 'ANONYMOUS_ALLOWED',
  }),
  entry(
    'activation_modes',
    ev,
    { kind: 'enumSet', values: ['DESK', 'SELF_APP', 'FIRST_TOPUP'] },
    ORG,
    {
      default: ['DESK'],
    },
  ),
  entry('lost_media_policy', ev, oneOf('END_OF_LIFE', 'REACTIVATE'), ORG, {
    default: 'END_OF_LIFE',
  }),
  entry('deposit_cash_return_single_max', ev, amount, ORG, {
    default: 50000,
    cappedBy: 'deposit_cash_return_single_max_cap',
  }),
  entry('other_payment_proof_threshold', ev, amount, ORG, {
    default: 10000,
    cappedBy: 'other_payment_proof_threshold_cap',
  }),
  entry('other_payment_supervisor_threshold', ev, amount, ORG, {
    default: 50000,
    cappedBy: 'other_payment_supervisor_threshold_cap',
  }),
  entry('reversal_window_minutes', ev, int(0, 60), ORG, { default: 15 }),
  entry('tap_replay_window_seconds', ev, int(0, 600), OPE, { default: 120 }),
  entry('sync_deadline_hours', ev, int(1, 720), OPE, { default: 72 }),
  entry('card_topup_daily_max_per_card', ev, amount, OPE, { default: 100000 }),
  entry('card_alert_cards_per_wallet', ev, int(2, 20), OPE, { default: 3 }),
  entry('online_connect_timeout_ms', ev, int(1000, 5000), OPE, { default: 2000 }),
  entry('online_total_timeout_ms', ev, int(2000, 6000), OPE, { default: 3000 }),
  entry('online_retries', ev, int(0, 3), OPE, { default: 2 }),
  entry('pending_sync_seconds', ev, int(10, 300), OPE, { default: 30 }),
  entry('reconcile_sync_seconds', ev, int(60, 1800), OPE, { default: 300 }),
  entry('heartbeat_seconds', ev, int(30, 300), OPE, { default: 60 }),
  entry('local_retention_days', ev, int(7, 30), OPE, { default: 7 }),
  entry('wallet_scope', ['ORGANIZER', 'EVENT'], oneOf('EVENT'), ORG, { default: 'EVENT' }),
  entry(
    'spend_order',
    ['PLATFORM', 'OPERATOR', 'ORGANIZER', 'EVENT'],
    oneOf('PROMO_FIRST', 'PAID_FIRST'),
    ORG,
    {
      default: 'PROMO_FIRST',
    },
  ),
  entry(
    'psp_fee_bearer',
    ['OPERATOR', 'ORGANIZER', 'EVENT'],
    oneOf('ORGANIZER', 'OPERATOR', 'CUSTOMER'),
    OPE,
    {
      default: 'ORGANIZER',
    },
  ),
  entry('deposit_cash_return_single_max_cap', ['OPERATOR'], amount, OPE),
  entry('other_payment_proof_threshold_cap', ['OPERATOR'], amount, OPE, { default: 10000 }),
  entry('other_payment_supervisor_threshold_cap', ['OPERATOR'], amount, OPE, { default: 50000 }),
  entry('enrollment_max_failures_per_hour', ['OPERATOR'], int(3, 10), OPE, { default: 6 }),
  entry('enrollment_alert_failures_per_hour', ['OPERATOR'], int(5, 200), OPE, { default: 20 }),
  entry(
    'customer_app_mode',
    ['OPERATOR'],
    oneOf('NONE', 'MEDIA_TOPUP', 'MEDIA_TOPUP_QR', 'APP_WALLET'),
    OPE,
    { default: 'NONE' },
  ),
  entry(
    'vendor_pin_mode',
    ['EVENT', 'PARTICIPATION'],
    oneOf('GENERATED', 'SELF_CHOSEN'),
    'MERCHANT_ADMIN',
    { default: 'GENERATED' },
  ),
  entry('cashier_access_method', ev, oneOf('IN_PERSON', 'SMS', 'EMAIL'), ORG, {
    default: 'IN_PERSON',
  }),
];

/**
 * Valeurs admises en production quand elles sont plus étroites que le type : seul `NONE` pour le mode de l'app
 * cliente (OP-B3). Propre au back-office (la source l'exprime en commentaire) ; le test vérifie que ces valeurs
 * appartiennent au type.
 */
export const PRODUCTION_VALUES: Readonly<Record<string, readonly string[]>> = {
  customer_app_mode: ['NONE'],
};

const BY_KEY: ReadonlyMap<string, CatalogEntry> = new Map(SETTINGS_CATALOG.map((e) => [e.key, e]));
export const catalogEntry = (key: string): CatalogEntry | undefined => BY_KEY.get(key);

export type ConfigLevelName = 'platform' | 'operator' | 'organizer';
const LEVEL_UPPER: Record<ConfigLevelName, CatalogLevel> = {
  platform: 'PLATFORM',
  operator: 'OPERATOR',
  organizer: 'ORGANIZER',
};

/** Clés qui s'écrivent au niveau affiché. */
export const entriesForLevel = (level: ConfigLevelName): CatalogEntry[] =>
  SETTINGS_CATALOG.filter((e) => e.levels.includes(LEVEL_UPPER[level]));

/** Valeur non admise en production (signalée avant la publication). */
export function notAllowedInProduction(key: string, value: unknown): boolean {
  const allowed = PRODUCTION_VALUES[key];
  return allowed !== undefined && !allowed.includes(String(value));
}

/**
 * Rôle qui règle la clé à ce niveau (`regulatingRole` de l'API) : la plateforme règle son niveau, le prestataire le
 * sien et celui de ses organisateurs (ADR-349) ; à l'événement, le rôle désigné par le catalogue. Une clé réglée par un rôle que la personne ne tient pas
 * répond 403 (« qui règle quoi »).
 */
export function regulatingRole(
  entry: CatalogEntry,
  level: ConfigLevelName,
): 'PLATFORM_ADMIN' | 'OPERATOR_ADMIN' | 'ORGANIZER_ADMIN' | 'MERCHANT_ADMIN' {
  if (level === 'platform') return 'PLATFORM_ADMIN';
  // ADR-349 : le prestataire règle aussi la configuration de chacun de ses organisateurs.
  if (level === 'operator' || level === 'organizer') return 'OPERATOR_ADMIN';
  return entry.setBy;
}
