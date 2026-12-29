// Traduction SQLSTATE → ProblemCode (SPECIFICATION §5.7, contracts/problem-mapping.md).
// Seuls le SQLSTATE et le nom de contrainte sont lus : jamais le texte du message SQL.
import type { ProblemCode } from '@cashless/contracts';

export interface MappedProblem {
  code: ProblemCode;
  status: number;
}

export const SQLSTATE_MAP: Readonly<Record<string, MappedProblem>> = {
  CL001: { code: 'VALIDATION_FAILED', status: 422 },
  CL002: { code: 'IDEMPOTENCY_KEY_REUSED', status: 409 },
  CL003: { code: 'LEDGER_LOCKED', status: 409 },
  CL004: { code: 'EVENT_CLOSING', status: 409 },
  CL005: { code: 'PERIOD_CLOSED', status: 409 },
  CL006: { code: 'DEBIT_AUTHORITY_EDGE', status: 409 },
  CL007: { code: 'INSUFFICIENT_FUNDS', status: 422 },
  CL008: { code: 'WALLET_LIMIT_EXCEEDED', status: 422 },
  CL009: { code: 'MONTHLY_TOPUP_LIMIT_EXCEEDED', status: 422 },
  CL010: { code: 'BATCH_IN_PROGRESS', status: 409 },
  CL011: { code: 'BATCH_TOO_LARGE', status: 413 },
  CL012: { code: 'SEQ_GAP_NOT_FOUND', status: 409 },
  CL013: { code: 'HANDOVER_INVALID_STATE', status: 409 },
  CL014: { code: 'EDGE_NOT_CAUGHT_UP', status: 409 },
  CL015: { code: 'STALE_AUTHORITY_EPOCH', status: 409 },
  CL016: { code: 'SEQ_OUT_OF_ORDER', status: 409 },
  CL017: { code: 'CHAIN_BROKEN', status: 409 },
  CL018: { code: 'EVENT_TRANSITION_INVALID', status: 409 },
  CL019: { code: 'CLOSING_CONDITION_NOT_MET', status: 409 },
  CL020: { code: 'MEDIA_STATE_INVALID', status: 409 },
  CL021: { code: 'SEQ_OUT_OF_RANGE', status: 409 },
  CL022: { code: 'TAP_UNUSABLE', status: 409 },
  CL023: { code: 'APPROVAL_INVALID', status: 409 },
  // Terminaux (mission 5a : migrations 0022, 0023 ; traduction par le lot WP12).
  CL025: { code: 'ENROLLMENT_CODE_INVALID', status: 422 },
  CL026: { code: 'ENROLLMENT_CODE_EXPIRED', status: 422 },
  CL027: { code: 'DEVICE_MODE_NOT_ALLOWED', status: 422 },
  CL028: { code: 'DEVICE_SERIAL_IN_USE', status: 409 },
  CL029: { code: 'CONFLICT_STATE', status: 409 },
  CL030: { code: 'DEVICE_SUSPENDED', status: 403 },
  // Mission 5b (lot WP08, T037 ; data-model « Codes d'erreur nouveaux » ; ADR-123 pour CL036, CL040).
  CL031: { code: 'ENROLLMENT_EVENT_CLOSED', status: 422 },
  CL032: { code: 'VENDOR_SESSION_INVALID', status: 409 },
  CL033: { code: 'VENDOR_PIN_INVALID', status: 401 },
  CL034: { code: 'SALE_LINES_INVALID', status: 422 },
  CL035: { code: 'ALREADY_REVERSED', status: 409 },
  // 422 du contrat (le data-model disait 403) : décision du porteur, ADR-123.
  CL036: { code: 'REVERSAL_NOT_ALLOWED', status: 422 },
  // `422 QR_TOKEN_INVALID` du QR client : traduit par la route (WP13), jamais ici (ADR-123).
  CL037: { code: 'PAYMENT_REQUEST_NOT_PENDING', status: 409 },
  CL038: { code: 'MEDIA_BLOCKED', status: 422 },
  CL039: { code: 'WALLET_BLOCKED', status: 422 },
  CL040: { code: 'REVERSAL_WINDOW_EXPIRED', status: 409 },
  // Mission 6 (lot WP07) : 0036 (CL041, close_cash_session), 0037 (CL042), 0038 (CL043, CL044).
  // CL041 : le fermeur a compté la session -> 403 FORBIDDEN (0036).
  CL041: { code: 'FORBIDDEN', status: 403 },
  // CL042 : aucune configuration PSP utilisable, jamais de repli sur le défaut (0037).
  CL042: { code: 'PSP_NOT_CONFIGURED', status: 409 },
  // CL043 : contestation au-delà du montant net restant crédité -> 409 (0038, en-tête « Erreurs »).
  CL043: { code: 'CONFLICT_STATE', status: 409 },
  // CL044 : contestation non permise (non SUCCEEDED, non carte, autre portefeuille...) -> 409 (0038).
  CL044: { code: 'CONFLICT_STATE', status: 409 },
  // Mission 7 (lot WP01 ; interfaces.md § 1 ; migrations 0043 à 0046 et 0045 pour CL054, ADR-139/140).
  // CL045 : portée de politique invalide (autre prestataire) -> 404 neutre, pas d'oracle d'existence (0043).
  CL045: { code: 'NOT_FOUND', status: 404 },
  // CL046 : version de politique attendue différente (0043).
  CL046: { code: 'CONFLICT_STATE', status: 409 },
  // CL047 : cash_topup_offline vrai refusé, jamais autorisé hors ligne (0043, R-02).
  CL047: { code: 'VALIDATION_FAILED', status: 422 },
  // CL048 : brouillon de snapshot invalide = bug du producteur, alarme ; 500 sans message métier (0044).
  CL048: { code: 'INTERNAL_ERROR', status: 500 },
  // CL049 : version de snapshot non servie à ce terminal ou empreinte différente, accusé (0045).
  CL049: { code: 'SNAPSHOT_VERSION_UNKNOWN', status: 409 },
  // CL050 : aucun snapshot disponible pour ce terminal (aucune version, enveloppe pas prête) (0045).
  CL050: { code: 'CONFLICT_STATE', status: 409 },
  // CL051 : terminal non éligible au snapshot (interdit, sans événement, téléphone, aucune clé) (0045).
  CL051: { code: 'OFFLINE_NOT_ALLOWED', status: 403 },
  // CL052 : import du journal, terminal non REVOKED (0046).
  CL052: { code: 'CONFLICT_STATE', status: 409 },
  // CL053 : import du journal, empreinte des lots différente de la demande ou déjà appliqué (0046).
  CL053: { code: 'CONFLICT_STATE', status: 409 },
  // CL054 : troisième clé de signature valide par signataire (0045).
  CL054: { code: 'CONFLICT_STATE', status: 409 },
  // Mission 9b (migration 0085).
  // CL055 : montant d'un versement supérieur au droit net disponible, versements en cours déduits.
  CL055: { code: 'PAYOUT_EXCEEDS_ENTITLEMENT', status: 409 },
  // Mission 11a (migration 0091) : changement de lot non permis (champ hors liste blanche).
  // Même réponse que le refus d'un lot non modifiable du service (`conflict()`), aucun code
  // exposé nouveau.
  CL056: { code: 'CONFLICT_STATE', status: 409 },
  // Mission 10a (migration 0096) : identification au guichet (`create_kyc_verification`, `revoke_kyc_verification`).
  CL060: { code: 'ACCOUNT_REQUIRED', status: 422 },
  CL061: { code: 'FORBIDDEN', status: 403 },
  CL062: { code: 'VALIDATION_FAILED', status: 422 },
  CL063: { code: 'CONFLICT_STATE', status: 409 },
  // Mission AL (0154) : anomalie introuvable ou déjà traitée, levées aussi à l'exécution d'une
  // résolution (`record_anomaly_resolution`).
  CL066: { code: 'NOT_FOUND', status: 404 },
  CL068: { code: 'CONFLICT_STATE', status: 409 },
  CL163: { code: 'CONFLICT_STATE', status: 409 },
  // CL070 : passerelle locale reportée en V2 (ADR-304, mission A, migration 0103).
  CL070: { code: 'GATEWAY_V2_ONLY', status: 422 },
  // Mission 14m (migration 0116, SUP-08) : CL075 délai d'annulation non dépassé (passer par l'annulation ordinaire) ;
  // CL076 demande d'annulation déjà décidée, ou modification d'une demande décidée.
  CL075: { code: 'CONFLICT_STATE', status: 409 },
  CL076: { code: 'CONFLICT_STATE', status: 409 },
  // Mission 14m (migration 0120, WP06) : limite d'essais SMS tenue en base (5 en 10 minutes ; trigger du compte SMS).
  CL077: { code: 'RATE_LIMITED', status: 429 },
  // Mission RS (0138) : perte et contre-passation d'un achat « Autre » s'excluent, une perte par
  // achat, aucun rapprochement après la perte (ADR-420). Le rapprochement d'un montant ou d'un sens
  // différent lève CL047 (ci-dessus, 422).
  CL082: { code: 'CONFLICT_STATE', status: 409 },
  // Mission K (migration 0126, profil de l'utilisateur) : CL083 date de naissance future ; CL084 numéro déjà vérifié
  // par un autre compte du prestataire (révélé à la confirmation seulement, E9) ; CL085 prestataire du profil
  // différent de celui du compte.
  CL083: { code: 'PROFILE_BIRTH_DATE_INVALID', status: 422 },
  CL084: { code: 'PHONE_UNAVAILABLE', status: 409 },
  CL085: { code: 'VALIDATION_FAILED', status: 422 },
  // Mission E (migrations 0128 à 0130, personnel et droits ; jamais CL065 à CL085) : CL086 dernier OPERATOR_ADMIN
  // actif ; CL087 code d'activation du caissier invalide ou épuisé (réponse unique) ; CL088 PIN du caissier ou du
  // valideur verrouillé ; CL089 CASHIER et SUPERVISOR du même événement ; CL090 code d'activation du vendeur invalide
  // ou épuisé ; CL091 liaison du jeton d'approbation absente ou différente ; CL092 rôle d'événement sur un événement
  // CLOSED. Aucun message ne distingue les motifs d'un même code (NFR-001).
  CL086: { code: 'CONFLICT_STATE', status: 409 },
  CL087: { code: 'ACTIVATION_CODE_INVALID', status: 401 },
  CL088: { code: 'STAFF_PIN_INVALID', status: 401 },
  CL089: { code: 'CONFLICT_STATE', status: 409 },
  CL090: { code: 'ACTIVATION_CODE_INVALID', status: 401 },
  CL091: { code: 'APPROVAL_INVALID', status: 403 },
  CL092: { code: 'CONFLICT_STATE', status: 409 },
  // Mission RS (migrations 0136 à 0141, rattrapage de la SPEC 2.0 ; ADR-351, ADR-413) : CL093 achat « Autre » non
  // admis (hors PLATFORM, hors ligne) ; CL094 preuve exigée ; CL095 jeton du superviseur exigé ; CL096 total déclaré
  // manquant ; CL097 caution figée ; CL098 transition de versement refusée ; CL099 même personne ; CL100 jour fermé
  // verrouillé ; CL101 redevance sans versement lié ; CL102 comptage périmé (ADR-421).
  CL093: { code: 'OTHER_PAYMENT_NOT_ALLOWED', status: 409 },
  CL094: { code: 'OTHER_PAYMENT_PROOF_REQUIRED', status: 422 },
  CL095: { code: 'APPROVAL_REQUIRED', status: 403 },
  CL096: { code: 'OTHER_COUNT_MISSING', status: 409 },
  CL097: { code: 'DEPOSIT_FROZEN', status: 409 },
  CL098: { code: 'PAYOUT_TRANSITION_REFUSED', status: 409 },
  CL099: { code: 'PAYOUT_SAME_PERSON', status: 409 },
  CL100: { code: 'CLOSED_DAY_LOCKED', status: 409 },
  CL101: { code: 'ROYALTY_PAYOUT_MISMATCH', status: 409 },
  CL102: { code: 'CONFLICT_STATE', status: 409 },
  // Mission MU (migration 0148, virement PSP) : CL103 référence bancaire déjà enregistrée pour ce
  // PSP ; CL104 demande, écriture ou montant incohérents.
  CL103: { code: 'CONFLICT_STATE', status: 409 },
  CL104: { code: 'CONFLICT_STATE', status: 409 },
  // Mission AL (WP10, 0155) : vendeur non habilité sur le point de vente du terminal (ADR-277).
  CL162: { code: 'VENDOR_NOT_ALLOWED', status: 403 },
  // Au plus 100 vendeurs actifs habilités par point de vente.
  CL170: { code: 'CONFLICT_STATE', status: 409 },
  // Mission AL (migration 0160, ADR-441) : réglage de frais, de caution ou de plafond refusé.
  CL160: { code: 'VALIDATION_FAILED', status: 422 },
  P0002: { code: 'NOT_FOUND', status: 404 },
  // FR-024 : seul usage prévu en V1, le terminal révoqué (`open_offline_batch`,
  // `record_device_heartbeat`, `assert_device_active`). Le SQLSTATE seul ne distingue pas un refus
  // de politique RLS ni un droit refusé (aussi 42501) ; ils ne peuvent survenir qu'en cas de défaut
  // de l'API (toute requête passe par TenantTx).
  '42501': { code: 'DEVICE_REVOKED', status: 403 },
  P0001: { code: 'INTERNAL_ERROR', status: 500 },
};

/**
 * Contraintes CHECK « deux personnes distinctes » (anonymes dans le schéma : noms générés par PostgreSQL).
 * Nom → définition attendue ; un test d'intégration compare à pg_get_constraintdef (échec si renumérotées).
 */
export const DOUBLE_VALIDATION_CONSTRAINTS: Readonly<Record<string, string>> = {
  journal_transaction_check:
    "CHECK (((source <> 'BACKOFFICE'::text) OR ((created_by IS NOT NULL) AND (approved_by IS NOT NULL) AND (approved_by <> created_by))))",
  payout_check: 'CHECK ((approved_by <> initiated_by))',
  device_seq_registry_check2:
    "CHECK (((outcome <> 'WAIVED'::text) OR ((created_by IS NOT NULL) AND (approved_by IS NOT NULL) AND (approved_by <> created_by) AND (reason IS NOT NULL))))",
  debit_authority_handover_check4:
    "CHECK (((status <> 'FORCED'::text) OR (direction = 'TO_EDGE'::text) OR ((approved_by IS NOT NULL) AND (approved_by <> requested_by) AND (reason IS NOT NULL))))",
  approval_request_check: 'CHECK (((decided_by IS NULL) OR (decided_by <> requested_by)))',
};

/**
 * Violations d'unicité traduites, par nom de contrainte (A19) : liste fermée ; tout autre `23505`
 * reste `500` (une unicité inattendue est un défaut, pas un refus métier).
 */
export const UNIQUE_CONSTRAINTS: Readonly<Record<string, MappedProblem>> = {
  journal_transaction_reverses_once: { code: 'ALREADY_REVERSED', status: 409 },
};

/** Détail propre à un SQLSTATE, à la place de celui du code (jamais le texte du message SQL). */
export const SQLSTATE_DETAILS: Readonly<Record<string, string>> = {
  CL160:
    'Les frais d’activation et la caution (frais du moyen de paiement compris s’ils sont au ' +
    'festivalier) dépassent ensemble le plafond d’un portefeuille anonyme de l’événement.',
};

/** Motif stable (`reason`) d'un SQLSTATE, pour que le back-office dise pourquoi. */
export const SQLSTATE_REASONS: Readonly<Record<string, string>> = {
  CL160: 'FIRST_CREDIT_OVER_CAP',
};

const INTERNAL: MappedProblem = { code: 'INTERNAL_ERROR', status: 500 };

/** Une erreur `pg` porte un SQLSTATE de 5 caractères dans `code` (et parfois `constraint`). */
export function isSqlError(error: unknown): error is { code: string; constraint?: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { code?: unknown }).code === 'string' &&
    /^[0-9A-Z]{5}$/.test((error as { code: string }).code)
  );
}

export function mapSqlState(sqlstate: string, constraint?: string): MappedProblem {
  if (sqlstate === '23514') {
    return constraint !== undefined && constraint in DOUBLE_VALIDATION_CONSTRAINTS
      ? { code: 'FORBIDDEN', status: 403 }
      : { code: 'VALIDATION_FAILED', status: 422 };
  }
  if (sqlstate === '23505')
    return (
      (constraint !== undefined && Object.hasOwn(UNIQUE_CONSTRAINTS, constraint)
        ? UNIQUE_CONSTRAINTS[constraint]
        : undefined) ?? INTERNAL
    );
  return SQLSTATE_MAP[sqlstate] ?? INTERNAL;
}
