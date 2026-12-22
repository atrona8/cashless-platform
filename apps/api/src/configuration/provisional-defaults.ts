// Valeurs provisoires de SPECIFICATION §17.2 (research R-07, C-006) : codées, paramétrables, jamais présentées comme
// validées. Chacune porte la personne qui doit la confirmer. Une valeur saisie explicitement n'est plus provisoire.

export interface ProvisionalField {
  field: string;
  confirm_by: string;
}

const JURIST = 'juriste';
const ACCOUNTANT = 'expert-comptable';
const PROJECT_OWNER = 'porteur du projet';

/** Champs d'un profil de législation tels que l'API les reçoit (montants en unités mineures). */
export interface JurisdictionProfileInput {
  country_code: string;
  valid_from: string;
  breakage_destination?: string;
  max_wallet_balance?: number | string | null;
  kyc_threshold?: number | string | null;
  unidentified_max_balance?: number | string | null;
  unidentified_monthly_limit?: number | string | null;
  identified_monthly_limit?: number | string | null;
  rules?: Record<string, unknown>;
  default_payout_delay?: number;
  default_payout_day_type?: 'BUSINESS' | 'CALENDAR';
  payout_delay_max?: number;
}

export interface CompletedJurisdictionProfile {
  country_code: string;
  valid_from: string;
  breakage_destination: string;
  max_wallet_balance: number | string | null;
  kyc_threshold: number | string | null;
  unidentified_max_balance: number | string | null;
  unidentified_monthly_limit: number | string | null;
  identified_monthly_limit: number | string | null;
  /** Contient `provisional` : la liste des champs restés à leur défaut provisoire. */
  rules: Record<string, unknown>;
  /** Versement unique (ADR-413) : 3 jours `BUSINESS`, 30 au plus (SPEC §4.2). */
  default_payout_delay: number;
  default_payout_day_type: 'BUSINESS' | 'CALENDAR';
  payout_delay_max: number;
}

interface ProvisionalValue {
  value: unknown;
  confirmBy: string;
}

/** Défauts provisoires communs à tout pays. */
const COMMON: Record<string, ProvisionalValue> = {
  // Destination de la casse : selon le profil (§4.2) ; à défaut l'organisateur, partage selon le contrat.
  breakage_destination: { value: 'ORGANIZER', confirmBy: JURIST },
};

/** Défauts provisoires par pays (ADR-48, OP-N3). Sénégal : plafonds mensuels, pas de plafond de solde. */
const BY_COUNTRY: Record<string, Record<string, ProvisionalValue>> = {
  SN: {
    unidentified_monthly_limit: { value: 200000, confirmBy: JURIST },
    identified_monthly_limit: { value: 2000000, confirmBy: JURIST },
    max_wallet_balance: { value: null, confirmBy: JURIST },
    unidentified_max_balance: { value: null, confirmBy: JURIST },
    // TVA 18 % TTC sur frais et commissions.
    'rules.taxes': { value: { VAT: { rate_bps: 1800, inclusive: true } }, confirmBy: ACCOUNTANT },
  },
};

/**
 * Complète un profil : un champ omis prend son défaut provisoire et son nom est consigné dans `rules.provisional`.
 * Un champ fourni, même `null`, est une saisie explicite.
 */
export function completeJurisdictionProfile(
  input: JurisdictionProfileInput,
): CompletedJurisdictionProfile {
  const defaults = { ...COMMON, ...(BY_COUNTRY[input.country_code] ?? {}) };
  const provisional: ProvisionalField[] = [];
  const given = input as unknown as Record<string, unknown>;
  const pick = <T>(field: string, fallback: T): T => {
    if (given[field] !== undefined) return given[field] as T;
    const provisionalDefault = defaults[field];
    if (!provisionalDefault) return fallback;
    provisional.push({ field, confirm_by: provisionalDefault.confirmBy });
    return provisionalDefault.value as T;
  };
  const { provisional: _previous, ...rules } = input.rules ?? {};
  if (rules.taxes === undefined && defaults['rules.taxes']) {
    rules.taxes = defaults['rules.taxes'].value;
    provisional.push({ field: 'rules.taxes', confirm_by: defaults['rules.taxes'].confirmBy });
  }
  const completed = {
    country_code: input.country_code,
    valid_from: input.valid_from,
    breakage_destination: pick<string>('breakage_destination', 'ORGANIZER'),
    max_wallet_balance: pick<number | string | null>('max_wallet_balance', null),
    kyc_threshold: pick<number | string | null>('kyc_threshold', null),
    unidentified_max_balance: pick<number | string | null>('unidentified_max_balance', null),
    unidentified_monthly_limit: pick<number | string | null>('unidentified_monthly_limit', null),
    identified_monthly_limit: pick<number | string | null>('identified_monthly_limit', null),
  };
  return {
    ...completed,
    rules: { ...rules, provisional },
    default_payout_delay: input.default_payout_delay ?? 3,
    default_payout_day_type: input.default_payout_day_type ?? 'BUSINESS',
    payout_delay_max: input.payout_delay_max ?? 30,
  };
}

/** Champs provisoires d'un profil enregistré (`rules.provisional`), pour `provisional_fields` des réponses. */
export function provisionalFields(rules: unknown): ProvisionalField[] {
  const list = (rules as { provisional?: unknown } | null)?.provisional;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (item): item is ProvisionalField =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as ProvisionalField).field === 'string' &&
      typeof (item as ProvisionalField).confirm_by === 'string',
  );
}

export const PROVISIONAL_CONFIRMERS = { JURIST, ACCOUNTANT, PROJECT_OWNER } as const;
