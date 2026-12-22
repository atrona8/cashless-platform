// Catalogue des réglages (SPECIFICATION §4.2, §9.8 ; research R-05) : pour chaque clé, où elle est stockée, à quels
// niveaux de la cascade elle se règle, son type et ses bornes fixes, le rôle qui la règle et son défaut.
// Les bornes fixes sont celles des CHECK de la table `event` : un test d'intégration les compare une à une
// (test/integration/configuration/cascade.spec.ts, « catalogue et schéma »). Une borne ne se change qu'aux deux
// endroits, par une migration.

/** Niveaux de la cascade, du plus général au plus précis (§4.1). */
export const CONFIG_LEVELS = [
  'PLATFORM',
  'OPERATOR',
  'ORGANIZER',
  'EVENT',
  'PARTICIPATION',
] as const;
export type ConfigLevel = (typeof CONFIG_LEVELS)[number];

/**
 * Modes de l'application cliente, du plus restreint au plus large (SPEC 2.0 §17, ADR-306 ; mission 14f, WP02).
 * `APP_WALLET` est à part : permis seulement s'il est listé par le plafond du pays.
 */
export const CUSTOMER_APP_MODES = ['NONE', 'MEDIA_TOPUP', 'MEDIA_TOPUP_QR', 'APP_WALLET'] as const;
export type CustomerAppMode = (typeof CUSTOMER_APP_MODES)[number];

/** Rôles qui règlent une configuration. */
export type SettingRole =
  | 'PLATFORM_ADMIN'
  | 'OPERATOR_ADMIN'
  | 'ORGANIZER_ADMIN'
  | 'MERCHANT_ADMIN';

export type SettingType =
  | { kind: 'enum'; values: readonly string[] }
  | { kind: 'enumSet'; values: readonly string[] }
  /** Entier borné (durées, nombres). */
  | { kind: 'int'; min: number; max: number }
  /** Montant en unités mineures, ≥ 0 : entier ou chaîne de chiffres (jamais un flottant). */
  | { kind: 'amount' }
  /** Booléen strict (`true` ou `false`, jamais une chaîne ni un entier). */
  | { kind: 'boolean' }
  | { kind: 'datetime'; nullable: boolean }
  | { kind: 'uuid'; nullable: boolean }
  | { kind: 'text'; maxLength: number };

export interface SettingDefinition {
  key: string;
  /** Colonne de `event` (bornée aussi par la base), ou clé de `config_version.settings`. */
  storage: { kind: 'EVENT_COLUMN'; column: string } | { kind: 'SETTINGS' };
  /** Niveaux où la clé peut être écrite. */
  levels: readonly ConfigLevel[];
  type: SettingType;
  /** Rôle qui la règle aux niveaux organisateur, événement et participation (§4.2, §9.8, FR-010). */
  setBy: 'OPERATOR_ADMIN' | 'ORGANIZER_ADMIN' | 'MERCHANT_ADMIN';
  /** Valeur par défaut (celle du schéma pour une colonne) ; `undefined` : aucune. */
  default?: unknown;
  /** Défaut provisoire de §17.2 : à confirmer, et par qui. */
  provisional?: { confirmBy: string };
  /** Clé d'un niveau supérieur qui plafonne cette valeur. */
  cappedBy?: string;
  /** Fait partie de la configuration résolue (faux : attribut de l'événement, hors cascade). */
  resolved: boolean;
  /** Modifiable seulement tant que l'événement est `DRAFT`. */
  draftOnly?: boolean;
}

const column = (
  key: string,
  type: SettingType,
  setBy: SettingDefinition['setBy'],
  rest: Partial<
    Pick<SettingDefinition, 'default' | 'provisional' | 'cappedBy' | 'resolved' | 'draftOnly'>
  > = {},
): SettingDefinition => ({
  key,
  storage: { kind: 'EVENT_COLUMN', column: key },
  levels: ['EVENT'],
  type,
  setBy,
  resolved: true,
  ...rest,
});

const setting = (
  key: string,
  levels: readonly ConfigLevel[],
  type: SettingType,
  setBy: SettingDefinition['setBy'],
  rest: Partial<Pick<SettingDefinition, 'default' | 'provisional' | 'cappedBy'>> = {},
): SettingDefinition => ({
  key,
  storage: { kind: 'SETTINGS' },
  levels,
  type,
  setBy,
  resolved: true,
  ...rest,
});

const int = (min: number, max: number): SettingType => ({ kind: 'int', min, max });
const oneOf = (...values: string[]): SettingType => ({ kind: 'enum', values });

const DEFINITIONS: readonly SettingDefinition[] = [
  // --- Attributs de l'événement (organisateur) : hors cascade, soumis à « qui règle quoi » et aux bornes.
  column('name', { kind: 'text', maxLength: 200 }, 'ORGANIZER_ADMIN', { resolved: false }),
  column('starts_at', { kind: 'datetime', nullable: true }, 'ORGANIZER_ADMIN', { resolved: false }),
  column('ends_at', { kind: 'datetime', nullable: true }, 'ORGANIZER_ADMIN', { resolved: false }),
  column('jurisdiction_id', { kind: 'uuid', nullable: false }, 'ORGANIZER_ADMIN', {
    resolved: false,
  }),
  column('contract_id', { kind: 'uuid', nullable: true }, 'ORGANIZER_ADMIN', { resolved: false }),
  // Détenteur du guichet (ADR-313 ; en modèle PLATFORM, la plateforme détient l'argent et émet les
  // UV) : colonne qui fait foi, obligatoire, sans défaut, jamais dans la cascade (§4.4, C-003).
  column('funds_holder', oneOf('ORGANIZER', 'OPERATOR', 'THIRD_PARTY'), 'ORGANIZER_ADMIN', {
    resolved: false,
    draftOnly: true,
  }),
  column('funds_holder_party_id', { kind: 'uuid', nullable: true }, 'ORGANIZER_ADMIN', {
    resolved: false,
    draftOnly: true,
  }),

  // --- Réglages de l'événement portés par ses colonnes, réglés par l'organisateur (§4.2).
  column('identity_mode', oneOf('ANONYMOUS_ALLOWED', 'ACCOUNT_REQUIRED'), 'ORGANIZER_ADMIN', {
    default: 'ANONYMOUS_ALLOWED',
  }),
  column(
    'activation_modes',
    { kind: 'enumSet', values: ['DESK', 'SELF_APP', 'FIRST_TOPUP'] },
    'ORGANIZER_ADMIN',
    { default: ['DESK'] },
  ),
  column('lost_media_policy', oneOf('END_OF_LIFE', 'REACTIVATE'), 'ORGANIZER_ADMIN', {
    default: 'END_OF_LIFE',
  }),
  column('deposit_cash_return_single_max', { kind: 'amount' }, 'ORGANIZER_ADMIN', {
    default: 50000,
    cappedBy: 'deposit_cash_return_single_max_cap',
  }),
  // Achat « Autre » (ADR-351) : au-delà, preuve du paiement, puis superviseur distinct du caissier.
  column('other_payment_proof_threshold', { kind: 'amount' }, 'ORGANIZER_ADMIN', {
    default: 10000,
    cappedBy: 'other_payment_proof_threshold_cap',
  }),
  column('other_payment_supervisor_threshold', { kind: 'amount' }, 'ORGANIZER_ADMIN', {
    default: 50000,
    cappedBy: 'other_payment_supervisor_threshold_cap',
  }),
  column('reversal_window_minutes', int(0, 60), 'ORGANIZER_ADMIN', { default: 15 }),

  // --- Réglages de l'événement réglés par le prestataire (§4.2, §9.8, ADR-61, ADR-73, ADR-76, ADR-77).
  column('tap_replay_window_seconds', int(0, 600), 'OPERATOR_ADMIN', { default: 120 }),
  column('sync_deadline_hours', int(1, 720), 'OPERATOR_ADMIN', { default: 72 }),
  column('card_topup_daily_max_per_card', { kind: 'amount' }, 'OPERATOR_ADMIN', {
    default: 100000,
  }),
  column('card_alert_cards_per_wallet', int(2, 20), 'OPERATOR_ADMIN', { default: 3 }),
  column('online_connect_timeout_ms', int(1000, 5000), 'OPERATOR_ADMIN', { default: 2000 }),
  column('online_total_timeout_ms', int(2000, 6000), 'OPERATOR_ADMIN', { default: 3000 }),
  column('online_retries', int(0, 3), 'OPERATOR_ADMIN', { default: 2 }),
  column('pending_sync_seconds', int(10, 300), 'OPERATOR_ADMIN', { default: 30 }),
  column('reconcile_sync_seconds', int(60, 1800), 'OPERATOR_ADMIN', { default: 300 }),
  column('heartbeat_seconds', int(30, 300), 'OPERATOR_ADMIN', { default: 60 }),
  column('local_retention_days', int(7, 30), 'OPERATOR_ADMIN', { default: 7 }),

  // --- Réglages de la cascade (config_version.settings).
  // Seul `EVENT` est accepté dans cette mission : le grand livre partagé par organisateur est hors périmètre (C-007).
  setting('wallet_scope', ['ORGANIZER', 'EVENT'], oneOf('EVENT'), 'ORGANIZER_ADMIN', {
    default: 'EVENT',
  }),
  setting(
    'spend_order',
    ['PLATFORM', 'OPERATOR', 'ORGANIZER', 'EVENT'],
    oneOf('PROMO_FIRST', 'PAID_FIRST'),
    'ORGANIZER_ADMIN',
    {
      default: 'PROMO_FIRST',
    },
  ),
  // Qui paie les frais PSP : choisi par le PRESTATAIRE pour chaque organisateur (et, au besoin, chaque événement),
  // jamais par l'organisateur (décision du porteur du 11/12/2026, ADR-347 : un organisateur ne peut plus imputer les
  // frais au prestataire ni aux festivaliers de lui-même).
  setting(
    'psp_fee_bearer',
    ['OPERATOR', 'ORGANIZER', 'EVENT'],
    oneOf('ORGANIZER', 'OPERATOR', 'CUSTOMER'),
    'OPERATOR_ADMIN',
    {
      default: 'ORGANIZER',
    },
  ),
  // Maximum fixé par le prestataire pour `deposit_cash_return_single_max` des événements (§4.2).
  setting('deposit_cash_return_single_max_cap', ['OPERATOR'], { kind: 'amount' }, 'OPERATOR_ADMIN'),
  // Maximums du prestataire pour les deux seuils « Autre » des événements (ADR-351).
  setting('other_payment_proof_threshold_cap', ['OPERATOR'], { kind: 'amount' }, 'OPERATOR_ADMIN', {
    default: 10000,
  }),
  setting(
    'other_payment_supervisor_threshold_cap',
    ['OPERATOR'],
    { kind: 'amount' },
    'OPERATOR_ADMIN',
    { default: 50000 },
  ),
  // Limites d'enrôlement (ADR-412, §4.2) ; bornes aussi tenues en base (0141).
  setting('enrollment_max_failures_per_hour', ['OPERATOR'], int(3, 10), 'OPERATOR_ADMIN', {
    default: 6,
  }),
  setting('enrollment_alert_failures_per_hour', ['OPERATOR'], int(5, 200), 'OPERATOR_ADMIN', {
    default: 20,
  }),
  // Mode de l'app cliente du prestataire (OP-B3) : `NONE` par défaut, seul `NONE` en production. Aucun usage ne
  // le lit encore (contrôles `APP_USE_NOT_ALLOWED` : mission H).
  setting('customer_app_mode', ['OPERATOR'], oneOf(...CUSTOMER_APP_MODES), 'OPERATOR_ADMIN', {
    default: 'NONE',
  }),
  // Mission E (R-24, E13) : mode du PIN des vendeurs, réglé par l'organisateur (événement) et par le MERCHANT_ADMIN
  // (participation), sans double validation en LIVE (exception nommée de la SPEC §4.2). Seule clé à `MERCHANT_ADMIN`.
  setting(
    'vendor_pin_mode',
    ['EVENT', 'PARTICIPATION'],
    oneOf('GENERATED', 'SELF_CHOSEN'),
    'MERCHANT_ADMIN',
    {
      default: 'GENERATED',
    },
  ),
  // Mission E (R-24) : envoi du code d'activation du caissier, réglé par l'organisateur à l'événement.
  setting(
    'cashier_access_method',
    ['EVENT'],
    oneOf('IN_PERSON', 'SMS', 'EMAIL'),
    'ORGANIZER_ADMIN',
    {
      default: 'IN_PERSON',
    },
  ),
];

export const SETTINGS_CATALOG: ReadonlyMap<string, SettingDefinition> = new Map(
  DEFINITIONS.map((d) => [d.key, d]),
);

export function settingOf(key: string): SettingDefinition | undefined {
  return SETTINGS_CATALOG.get(key);
}

/** Clés de la configuration résolue, dans l'ordre du catalogue. */
export function resolvedKeys(): SettingDefinition[] {
  return DEFINITIONS.filter((d) => d.resolved);
}

/** Clés portées par une colonne de `event`. */
export function eventColumnKeys(): SettingDefinition[] {
  return DEFINITIONS.filter((d) => d.storage.kind === 'EVENT_COLUMN');
}

/**
 * Rôle qui règle une clé à un niveau : la plateforme règle son niveau ; le PRESTATAIRE règle le sien ET celui de chacun
 * de ses organisateurs (décision du porteur du 11/12/2026, ADR-349 : l'organisateur ne règle plus sa configuration) ;
 * à l'événement, le rôle désigné par le catalogue.
 */
export function regulatingRole(definition: SettingDefinition, level: ConfigLevel): SettingRole {
  if (level === 'PLATFORM') return 'PLATFORM_ADMIN';
  if (level === 'OPERATOR' || level === 'ORGANIZER') return 'OPERATOR_ADMIN';
  // `MERCHANT_ADMIN` ne règle qu'à la participation ; à l'événement, c'est l'organisateur (E13).
  if (definition.setBy === 'MERCHANT_ADMIN' && level === 'EVENT') return 'ORGANIZER_ADMIN';
  return definition.setBy;
}

/** Valeur résolue d'une clé : d'où elle vient (niveau, version) et si elle est provisoire. */
export interface ResolvedValue {
  value: unknown;
  /** Niveau qui définit la valeur ; `null` : défaut du catalogue. */
  level: ConfigLevel | null;
  version: number | null;
  config_version_id: string | null;
  provisional: boolean;
}

/** Configuration résolue à une date : une entrée par clé du catalogue (schéma `ResolvedConfigView` du contrat). */
export type ResolvedConfigView = Record<string, ResolvedValue>;

/** Anciens noms de clés encore présents dans des versions enregistrées (jamais réécrites : historique immuable). */
const RENAMED_KEYS: Readonly<Record<string, string>> = {
  // ADR-376 (UX-044).
  cash_refund_single_max_cap: 'deposit_cash_return_single_max_cap',
};

/** Réglages d'une version lue en base, sous les noms actuels. Une valeur au nom actuel l'emporte. */
export function withCurrentKeys(settings: Record<string, unknown>): Record<string, unknown> {
  const old = Object.keys(RENAMED_KEYS).filter((key) => key in settings);
  if (old.length === 0) return settings;
  const out = { ...settings };
  for (const key of old) {
    out[RENAMED_KEYS[key]!] ??= out[key];
    delete out[key];
  }
  return out;
}
