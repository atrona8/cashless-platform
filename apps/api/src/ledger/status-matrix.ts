// Types acceptés selon le statut de l'événement (SPECIFICATION §12.1, contracts/status-type-matrix.md).
// Le moteur refuse VALIDATION_FAILED avant d'appeler la base ; la base applique en plus le statut du grand livre.
import type { Source, TransactionType } from './types';

// `REFUND_WINDOW` n'existe plus au cycle de l'événement (ADR-302) : le cycle finit par SETTLING puis CLOSED.
export const EVENT_STATUSES = [
  'DRAFT',
  'LIVE',
  'CLOSING',
  'RECONCILING',
  'SETTLING',
  'CLOSED',
] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

/** Clé de la casse écrite à la restitution d'un bracelet : `breakage:<wallet_id>:<assignment_seq>`. */
export const COUNTER_BREAKAGE_KEY = /^breakage:[0-9a-f-]{36}:\d+$/i;
/** Clé de la casse de l'étape de clôture : `closing:<événement>:breakage…`. */
export const CLOSING_BREAKAGE_KEY = /^closing:[^:]+:breakage/i;
export type LedgerStatus = 'OPEN' | 'CLOSING' | 'LOCKED';

export interface StatusCheckInput {
  eventStatus: EventStatus;
  ledgerStatus: LedgerStatus;
  type: TransactionType;
  source: Source;
  /** Fonctions (`purpose`) des comptes débités par l'écriture. */
  debitPurposes?: readonly string[];
  /** Variante de la commande : `PRELOAD` (PROMO_CREDIT), `REGULARIZATION` (OPERATOR_FEE)… */
  variant?: string;
  /** Mode de caution de l'événement : `FROM_BALANCE` (C) ou `SEPARATE` (D). */
  depositMode?: 'FROM_BALANCE' | 'SEPARATE';
  /** Clé d'idempotence de la commande : la casse hors clôture n'est admise que sous la clé du guichet. */
  idempotencyKey?: string;
  /**
   * Type de la transaction contre-passée (`REVERSAL` seulement). Seul `ADJUSTMENT` change la
   * règle : l'annulation d'une perte « Autre » (ADR-477).
   */
  reversesType?: TransactionType;
}

export type StatusCheck = { ok: true } | { ok: false; reason: string };

/** Condition d'une cellule acceptée ; `true` = sans condition. */
type Rule =
  | true
  | {
      sources?: readonly Source[];
      variant?: string;
      depositMode?: 'SEPARATE';
      debitPurpose?: string;
      keyPatterns?: readonly RegExp[];
    };

const SYNC: readonly Source[] = ['OFFLINE_SYNC', 'EDGE_SYNC'];
const LIVE_TYPES: Partial<Record<TransactionType, Rule>> = Object.fromEntries(
  (
    [
      'TOPUP',
      'TOPUP_CASH',
      'TOPUP_OTHER',
      'PROMO_CREDIT',
      'PROMO_EXPIRY',
      'ACTIVATION_FEE',
      'DEPOSIT_TAKEN',
      'DEPOSIT_REFUNDED',
      'DEPOSIT_FORFEITED',
      'PURCHASE',
      'REVERSAL',
      'PITCH_FEE',
      'OPERATOR_FEE',
      'PLATFORM_FEE',
      'ANOMALY_RESOLUTION',
      'CASH_CLOSE',
      'CASH_DEPOSIT',
      'PSP_SETTLEMENT',
      'CHARGEBACK',
      'PAYOUT_INITIATED',
      'PAYOUT_CONFIRMED',
      'PAYOUT_FAILED',
      'ADJUSTMENT',
      'MERCHANT_DEBT_TRANSFER',
    ] as const
  ).map((type) => [type, true]),
);

/** Casse du guichet de retour : seule la clé `breakage:<wallet_id>:<assignment_seq>` est admise. */
const COUNTER_BREAKAGE: Rule = { keyPatterns: [COUNTER_BREAKAGE_KEY] };

/** Matrice par statut de l'événement ; `CLOSED` se lit selon le statut du grand livre (voir `matrixFor`). */
const MATRIX: Record<Exclude<EventStatus, 'CLOSED'>, Partial<Record<TransactionType, Rule>>> = {
  DRAFT: {
    PROMO_CREDIT: { variant: 'PRELOAD' },
    DEPOSIT_TAKEN: { depositMode: 'SEPARATE' },
    DEPOSIT_REFUNDED: { depositMode: 'SEPARATE' },
  },
  LIVE: { ...LIVE_TYPES, BREAKAGE: COUNTER_BREAKAGE },
  CLOSING: {
    PURCHASE: { sources: SYNC },
    TOPUP_CASH: { sources: SYNC },
    DEPOSIT_TAKEN: { sources: SYNC },
    TOPUP: { sources: ['PSP_WEBHOOK'] },
    REVERSAL: true,
    CASH_CLOSE: true,
    DEPOSIT_REFUNDED: true,
    PROMO_EXPIRY: true,
    CHARGEBACK: true,
    BREAKAGE: COUNTER_BREAKAGE,
  },
  RECONCILING: {
    PURCHASE: { sources: SYNC },
    TOPUP_CASH: { sources: SYNC },
    DEPOSIT_TAKEN: { sources: SYNC },
    // « les synchronisations et leurs REVERSAL » : seulement les annulations synchronisées.
    REVERSAL: { sources: SYNC },
    CASH_CLOSE: true,
    CASH_DEPOSIT: true,
    DESK_DEBT_TO_OPERATOR: { sources: ['BACKOFFICE'] },
    PSP_SETTLEMENT: true,
    ANOMALY_RESOLUTION: true,
    ADJUSTMENT: true,
    DEPOSIT_REFUNDED: true,
    PROMO_EXPIRY: true,
    CHARGEBACK: true,
    BREAKAGE: COUNTER_BREAKAGE,
  },
  SETTLING: {
    PITCH_FEE: true,
    MERCHANT_DEBT_TRANSFER: true,
    OPERATOR_FEE: true,
    PLATFORM_FEE: true,
    DESK_DEBT_TO_OPERATOR: { sources: ['BACKOFFICE'] },
    PAYOUT_INITIATED: true,
    PAYOUT_CONFIRMED: true,
    PAYOUT_FAILED: true,
    DEPOSIT_REFUNDED: true,
    PROMO_EXPIRY: true,
    CHARGEBACK: true,
    ADJUSTMENT: true,
    // Étape de clôture seule : la casse du guichet ne passe plus (§12.1) ; un bracelet déjà vidé
    // se restitue sans écriture de casse.
    BREAKAGE: { keyPatterns: [CLOSING_BREAKAGE_KEY] },
    DEPOSIT_FORFEITED: true,
  },
};

/** `CLOSED`, grand livre encore `CLOSING` (soldes restants tolérés). */
const CLOSED_WITH_BALANCES: Partial<Record<TransactionType, Rule>> = {
  // Seuls les versements depuis L-LEGAL-CASSE sont initiés ; confirmer ou constater l'échec d'un versement en cours
  // débite L-VERS-ENCOURS, pas le compte légal (sinon le versement légal ne pourrait jamais aboutir).
  PAYOUT_INITIATED: { debitPurpose: 'LEGAL_BREAKAGE' },
  PAYOUT_CONFIRMED: true,
  PAYOUT_FAILED: true,
  // §12.1 : une contestation « reçue entre CLOSED et le verrouillage est écrite normalement ».
  CHARGEBACK: true,
};

/** `CLOSED`, grand livre `LOCKED` : fermé à toute écriture (CL003 en base), la matrice n'admet rien. */
const CLOSED_LOCKED: Partial<Record<TransactionType, Rule>> = {};

function matrixFor(
  eventStatus: EventStatus,
  ledgerStatus: LedgerStatus,
): Partial<Record<TransactionType, Rule>> {
  if (eventStatus !== 'CLOSED') return MATRIX[eventStatus];
  return ledgerStatus === 'LOCKED' ? CLOSED_LOCKED : CLOSED_WITH_BALANCES;
}

/** Statuts où l'annulation d'une perte s'écrit (ADR-477 ; SPEC §12.1). */
const LOSS_CANCELLATION_STATUSES: readonly EventStatus[] = ['LIVE', 'RECONCILING'];

export function isAccepted(input: StatusCheckInput): StatusCheck {
  const { eventStatus, ledgerStatus, type, source } = input;
  const where = `événement ${eventStatus}${eventStatus === 'CLOSED' ? ` (grand livre ${ledgerStatus})` : ''}`;
  // REVERSAL d'un ADJUSTMENT : règle propre, à la place de la cellule. La base exige en plus la
  // preuve à deux personnes (CL001).
  if (type === 'REVERSAL' && input.reversesType === 'ADJUSTMENT')
    return source === 'BACKOFFICE' && LOSS_CANCELLATION_STATUSES.includes(eventStatus)
      ? { ok: true }
      : {
          ok: false,
          reason:
            'annulation d’un ADJUSTMENT acceptée seulement en BACKOFFICE, ' +
            `en LIVE ou RECONCILING : ${where}`,
        };
  const rule = matrixFor(eventStatus, ledgerStatus)[type];
  if (!rule) return { ok: false, reason: `${type} non accepté : ${where}` };
  if (rule === true) return { ok: true };
  if (rule.sources && !rule.sources.includes(source)) {
    return {
      ok: false,
      reason: `${type} accepté seulement en ${rule.sources.join(' ou ')} : ${where}`,
    };
  }
  if (rule.variant && input.variant !== rule.variant) {
    return {
      ok: false,
      reason: `${type} accepté seulement en variante ${rule.variant} : ${where}`,
    };
  }
  if (rule.depositMode && input.depositMode !== rule.depositMode) {
    return {
      ok: false,
      reason: `${type} accepté seulement en caution ${rule.depositMode} : ${where}`,
    };
  }
  if (rule.keyPatterns && !rule.keyPatterns.some((re) => re.test(input.idempotencyKey ?? ''))) {
    return {
      ok: false,
      reason: `${type} non accepté sous cette clé : ${where}`,
    };
  }
  if (rule.debitPurpose && !input.debitPurposes?.includes(rule.debitPurpose)) {
    return {
      ok: false,
      reason: `${type} accepté seulement au débit de ${rule.debitPurpose} : ${where}`,
    };
  }
  return { ok: true };
}
