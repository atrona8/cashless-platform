// Sécurité : liste fermée des 251 opérations relayées vers l'API (R-05, C-001) ; le reste rend 404.
// Le relais ne juge d'aucun droit (NFR-002) : l'API juge. À faire relire par une personne.

export interface BffOperation {
  /** Méthode acceptée du navigateur : le relais n'expose que GET et POST. */
  method: 'GET' | 'POST';
  /**
   * Méthode envoyée à l'API quand le contrat veut PATCH, PUT ou DELETE (14e, DM 01M96Q6DP6BM1B8CWQP53D31DD ;
   * DELETE : 14i, `removeClosedDay`) ; le navigateur n'envoie toujours que POST, seul `api-client.ts` lit
   * cette propriété.
   */
  upstream?: 'PATCH' | 'PUT' | 'DELETE';
  /** Chemin du contrat sans /v1. */
  path: string;
  /** Noms du contrat ; valeur UUID sauf si listée dans `enumParams`. */
  pathParams: readonly string[];
  enumParams?: Record<string, readonly string[]>;
  /**
   * Paramètres de chemin texte libre (`manufacturer`, `model`), longueur 1 à `maxLength` ; refus (404, comme une
   * opération inconnue) de `/`, `\`, `..`, `?`, `#`, `%`, de tout caractère de contrôle et du vide. Valeur transmise
   * par `encodeURIComponent` (`api-client.ts`). Mission AU, WP06.
   */
  textParams?: Record<string, { maxLength: number }>;
  /** Paramètres de requête admis (les autres sont ignorés). */
  query: readonly string[];
  /** Transmet `Idempotency-Key` ; la clé est alors obligatoire. */
  idempotent?: true;
  /** Écriture : soumise à la garde de l'authentification récente (NFR-003), avant toute lecture du corps. */
  write?: true;
  /** Corps de la requête (POST) : `json` par défaut (≤ 16 Kio), `csv` (≤ 1 Mio), `none` (aucun). */
  body?: 'json' | 'csv' | 'none';
  /** Plafond du corps JSON propre à l'opération (octets) ; absent : 16 Kio. `importDeviceJournal` (256 Kio) et les deux dépôts de photo du profil (3 Mio, mission K) en ont un. */
  maxBodyBytes?: number;
  /** Paramètres de chemin entiers stricts (chiffres seuls, sans signe ni zéro de tête), bornes incluses. */
  intParams?: Record<string, { min: number; max: number }>;
  /** Peut rendre text/csv. */
  csv?: true;
  /**
   * Photo (donnée personnelle) : le relais exige `X-Requested-With: bo` (ni navigation, ni balise `<img>`), et ne
   * relaie un succès que s'il est `image/jpeg` ou `image/png`, avec `nosniff` et une CSP fermée.
   */
  image?: true;
  /**
   * Relaie l'en-tête `X-Audit-Reason` du navigateur (motif d'une lecture croisée, 14m, ADR-337). Obligatoire pour
   * l'opération qui le porte ; jamais relayé pour les autres. Le motif n'est jamais journalisé (`log.ts`).
   */
  auditReason?: true;
  /**
   * Lecture que l'API réserve à une authentification récente : son `401 REAUTH_REQUIRED` est relayé comme celui d'une
   * écriture, la session est gardée (sans ce drapeau, le relais la détruit comme une session morte).
   */
  recentAuthRead?: true;
}

const OP = '/operators/{operator_id}';
const PAGE = ['cursor', 'limit'] as const;

/** Écriture du second lot : POST avec clé d'idempotence obligatoire, sous la garde de réauthentification. */
function get(
  path: string,
  pathParams: readonly string[],
  query: readonly string[] = [],
  intParams?: Record<string, { min: number; max: number }>,
) {
  return {
    method: 'GET',
    path,
    pathParams,
    query,
    ...(intParams ? { intParams } : {}),
  } as const satisfies BffOperation;
}

const KEY_INDEX = { key_index: { min: 0, max: 65535 } } as const;

function post(
  path: string,
  pathParams: readonly string[],
  body: 'json' | 'csv' | 'none' = 'json',
  query: readonly string[] = [],
  intParams?: Record<string, { min: number; max: number }>,
) {
  return {
    method: 'POST',
    path,
    pathParams,
    query,
    idempotent: true,
    write: true,
    body,
    ...(intParams ? { intParams } : {}),
  } as const satisfies BffOperation;
}

/** Écriture dont le contrat veut PATCH ou PUT : reçue en POST, transmise en `upstream`. */
function postAs(
  upstream: 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  pathParams: readonly string[],
  body: 'json' | 'none' = 'json',
) {
  return { ...post(path, pathParams, body), upstream } as const satisfies BffOperation;
}

/** PUT ou DELETE du contrat sans `Idempotency-Key` : écriture sous garde de réauthentification, sans clé. */
function writeAsNoKey(
  upstream: 'PUT' | 'DELETE',
  path: string,
  pathParams: readonly string[],
  body: 'json' | 'none',
) {
  return {
    method: 'POST',
    upstream,
    path,
    pathParams,
    query: [],
    write: true,
    body,
  } as const satisfies BffOperation;
}

/** Texte libre du contrat pour `manufacturer` et `model` : 1 à 100 caractères. */
const PHONE_MODEL_TEXT = {
  manufacturer: { maxLength: 100 },
  model: { maxLength: 100 },
} as const;

/** Les six valeurs de `ClosingStep` du contrat (vérifiées par `contract-match.test.ts`). */
const CLOSING_STEPS = [
  'PITCH_FEES',
  'OPERATOR_FEE',
  'PLATFORM_FEE',
  'BREAKAGE',
  'DEPOSIT_FORFEIT',
  'PROMO_EXPIRY',
] as const;

/** Période d'un graphe d'événement. */
const CHART_PERIOD = ['period', 'from', 'to'];

export const BFF_OPERATIONS = {
  getStaffProfile: { method: 'GET', path: '/staff/me', pathParams: [], query: [] },
  listEvents: {
    method: 'GET',
    path: `${OP}/events`,
    pathParams: ['operator_id'],
    query: ['organizer_id', 'status', ...PAGE],
  },
  getEvent: {
    method: 'GET',
    path: `${OP}/events/{event_id}`,
    pathParams: ['operator_id', 'event_id'],
    query: [],
  },
  getResolvedEventConfig: {
    method: 'GET',
    path: `${OP}/events/{event_id}/config`,
    pathParams: ['operator_id', 'event_id'],
    query: ['at', 'participation_id'],
  },
  listEventSales: {
    method: 'GET',
    path: '/events/{event_id}/sales',
    pathParams: ['event_id'],
    query: [...PAGE, 'pos_id', 'merchant_id', 'vendor_id', 'from', 'to', 'status'],
  },
  getSale: {
    method: 'GET',
    path: '/sales/{transaction_id}',
    pathParams: ['transaction_id'],
    query: [],
  },
  listAnomalies: {
    method: 'GET',
    path: '/anomalies',
    pathParams: [],
    query: [...PAGE, 'event_id', 'kind', 'status', 'from', 'to'],
  },
  requestAnomalyResolution: post('/anomalies/{anomaly_id}/resolution/approval-requests', [
    'anomaly_id',
  ]),
  classifyAnomaly: {
    method: 'POST',
    path: '/anomalies/{anomaly_id}/classification',
    pathParams: ['anomaly_id'],
    query: [],
    idempotent: true,
    write: true,
  },
  searchMedia: {
    method: 'GET',
    path: '/search/media',
    pathParams: [],
    query: ['nfc_uid', 'printed_code'],
  },
  getWalletOverview: {
    method: 'GET',
    path: '/search/wallets/{wallet_id}',
    pathParams: ['wallet_id'],
    query: [],
  },
  searchCustomerByPhone: { method: 'POST', path: '/search/customers', pathParams: [], query: [] },
  listDevices: {
    method: 'GET',
    path: '/devices',
    pathParams: [],
    query: [...PAGE, 'event_id', 'pos_id', 'status', 'app_mode'],
  },
  getDevice: {
    method: 'GET',
    path: '/devices/{device_id}',
    pathParams: ['device_id'],
    query: [],
  },
  listPhoneModels: { method: 'GET', path: '/phone-models', pathParams: [], query: [...PAGE] },
  listApprovalRequests: {
    method: 'GET',
    path: '/approval-requests',
    pathParams: [],
    query: ['status', 'action', ...PAGE],
  },
  getApprovalRequest: {
    method: 'GET',
    path: '/approval-requests/{approval_request_id}',
    pathParams: ['approval_request_id'],
    query: [],
  },
  getPartyStatement: {
    method: 'GET',
    path: `${OP}/events/{event_id}/statements/{party_kind}`,
    pathParams: ['operator_id', 'event_id', 'party_kind'],
    enumParams: { party_kind: ['MERCHANT', 'ORGANIZER', 'OPERATOR', 'PLATFORM'] },
    query: ['party_id', 'format', ...PAGE],
    csv: true,
  },
  getMerchantArticleStatement: {
    method: 'GET',
    path: `${OP}/events/{event_id}/statements/merchant-articles`,
    pathParams: ['operator_id', 'event_id'],
    query: ['party_id', 'format'],
    csv: true,
  },
  getEventRemainingBalances: {
    method: 'GET',
    path: `${OP}/events/{event_id}/remaining-balances`,
    pathParams: ['operator_id', 'event_id'],
    query: ['format'],
    csv: true,
  },
  listCashSessions: {
    method: 'GET',
    path: '/events/{event_id}/cash-sessions',
    pathParams: ['event_id'],
    query: ['status', ...PAGE],
  },
  getCashSession: {
    method: 'GET',
    path: '/cash-sessions/{cash_session_id}',
    pathParams: ['cash_session_id'],
    query: [],
  },
  listPayoutEntitlements: {
    method: 'GET',
    path: '/ledgers/{ledger_id}/payout-entitlements',
    pathParams: ['ledger_id'],
    query: [...PAGE],
  },
  listPayouts: {
    method: 'GET',
    path: '/ledgers/{ledger_id}/payouts',
    pathParams: ['ledger_id'],
    query: ['status', 'approval_request_id', ...PAGE],
  },
  getLedgerReconciliation: {
    method: 'GET',
    path: '/ledgers/{ledger_id}/reconciliation',
    pathParams: ['ledger_id'],
    query: [],
  },
  exportAccounting: {
    method: 'GET',
    path: `${OP}/accounting-exports`,
    pathParams: ['operator_id'],
    query: ['entity', 'from', 'to'],
    csv: true,
  },
  // --- Second lot (mission 14b) : 27 opérations de contracts/bff-operations.md ---
  approveApprovalRequest: post('/approval-requests/{approval_request_id}/approve', [
    'approval_request_id',
  ]),
  rejectApprovalRequest: post('/approval-requests/{approval_request_id}/reject', [
    'approval_request_id',
  ]),
  suspendDevice: post('/devices/{device_id}/suspend', ['device_id']),
  reactivateDevice: post('/devices/{device_id}/reactivate', ['device_id']),
  revokeDevice: post('/devices/{device_id}/revoke', ['device_id']),
  getMediaBatch: {
    method: 'GET',
    path: `${OP}/media-batches/{batch_id}`,
    pathParams: ['operator_id', 'batch_id'],
    query: [],
  },
  listMedia: {
    method: 'GET',
    path: `${OP}/media`,
    pathParams: ['operator_id'],
    query: [...PAGE, 'batch_id', 'status'],
  },
  getMediaAdmin: {
    method: 'GET',
    path: `${OP}/media/{media_id}`,
    pathParams: ['operator_id', 'media_id'],
    query: [],
  },
  blacklistMedia: post(`${OP}/media/{media_id}/blacklist`, ['operator_id', 'media_id']),
  reportMediaLost: post(`${OP}/media/{media_id}/loss`, ['operator_id', 'media_id']),
  recoverMedia: post(`${OP}/media/{media_id}/recovery`, ['operator_id', 'media_id'], 'none'),
  requestMediaReinstatement: post(`${OP}/media/{media_id}/reinstatement`, [
    'operator_id',
    'media_id',
  ]),
  // Corps jamais journalisé : log.ts ne consigne aucun corps pour aucune opération.
  createKycVerification: post('/kyc-verifications', []),
  revokeKycVerification: post('/kyc-verifications/{kyc_verification_id}/revoke', [
    'kyc_verification_id',
  ]),
  listPlatformConfigVersions: {
    method: 'GET',
    path: '/platform/config-versions',
    pathParams: [],
    query: [...PAGE],
  },
  createPlatformConfigVersion: post('/platform/config-versions', []),
  listOperatorConfigVersions: {
    method: 'GET',
    path: `${OP}/config-versions`,
    pathParams: ['operator_id'],
    query: [...PAGE],
  },
  createOperatorConfigVersion: post(`${OP}/config-versions`, ['operator_id']),
  listOrganizers: {
    method: 'GET',
    path: `${OP}/organizers`,
    pathParams: ['operator_id'],
    query: [...PAGE],
  },
  listOrganizerConfigVersions: {
    method: 'GET',
    path: `${OP}/organizers/{organizer_id}/config-versions`,
    pathParams: ['operator_id', 'organizer_id'],
    query: [...PAGE],
  },
  createOrganizerConfigVersion: post(`${OP}/organizers/{organizer_id}/config-versions`, [
    'operator_id',
    'organizer_id',
  ]),
  listPspConfigurations: {
    method: 'GET',
    path: '/organizers/{organizer_id}/psp-configurations',
    pathParams: ['organizer_id'],
    query: ['status', ...PAGE],
  },
  getPspConfiguration: {
    method: 'GET',
    path: '/psp-configurations/{psp_config_id}',
    pathParams: ['psp_config_id'],
    query: [],
  },
  createPspConfiguration: post('/organizers/{organizer_id}/psp-configurations', ['organizer_id']),
  storePspSecret: post('/organizers/{organizer_id}/psp-secrets', ['organizer_id']),
  requestPspConfigurationChange: post('/psp-configurations/{psp_config_id}/approval-requests', [
    'psp_config_id',
  ]),
  importAccountStatement: post(
    '/ledgers/{ledger_id}/accounts/{account_id}/statements',
    ['ledger_id', 'account_id'],
    'csv',
    ['source', 'statement_date', 'closing_balance'],
  ),
  listStatementLines: {
    method: 'GET',
    path: '/ledgers/{ledger_id}/statement-lines',
    pathParams: ['ledger_id'],
    query: ['account_id', 'matched', ...PAGE],
  },
  matchStatementLine: post('/statement-lines/{statement_line_id}/match', ['statement_line_id']),
  // --- Mission 14d : 22 opérations de contracts/bff-operations.md (listOrganizers existe déjà) ---
  getPlatformCashPosition: get('/platform/cash-position', []),
  // Mission J (ADR-313) : couverture de l'émission d'UV, lecture seule, PLATFORM_ADMIN.
  listIssuanceCoverage: get('/platform/issuance-coverage', []),
  listOperators: get('/operators', [], [...PAGE]),
  createOperator: post('/operators', []),
  getOperator: get(OP, ['operator_id']),
  listPlatformContracts: get(`${OP}/platform-contracts`, ['operator_id'], [...PAGE]),
  createPlatformContract: post(`${OP}/platform-contracts`, ['operator_id']),
  createPlatformContractVersion: post(`${OP}/platform-contracts/{contract_id}/versions`, [
    'operator_id',
    'contract_id',
  ]),
  listJurisdictionProfiles: get('/jurisdiction-profiles', [], ['country_code', ...PAGE]),
  getJurisdictionProfile: get('/jurisdiction-profiles/{profile_id}', ['profile_id']),
  createJurisdictionProfile: post('/jurisdiction-profiles', []),
  createJurisdictionProfileVersion: post('/jurisdiction-profiles/{profile_id}/versions', [
    'profile_id',
  ]),
  createOrganizer: post(`${OP}/organizers`, ['operator_id']),
  getOrganizer: get(`${OP}/organizers/{organizer_id}`, ['operator_id', 'organizer_id']),
  listOrganizerContracts: get(
    `${OP}/organizers/{organizer_id}/contracts`,
    ['operator_id', 'organizer_id'],
    [...PAGE],
  ),
  createOrganizerContract: post(`${OP}/organizers/{organizer_id}/contracts`, [
    'operator_id',
    'organizer_id',
  ]),
  createOrganizerContractVersion: post(`${OP}/contracts/{contract_id}/versions`, [
    'operator_id',
    'contract_id',
  ]),
  listTagKeys: get(`${OP}/tag-keys`, ['operator_id'], [...PAGE]),
  getTagKey: get(`${OP}/tag-keys/{key_index}`, ['operator_id', 'key_index'], [], KEY_INDEX),
  requestTagKey: post(`${OP}/tag-keys`, ['operator_id']),
  requestDekRotation: post(
    `${OP}/tag-keys/{key_index}/dek-rotations`,
    ['operator_id', 'key_index'],
    'none',
    [],
    KEY_INDEX,
  ),
  requestTagKeyRetirement: post(
    `${OP}/tag-keys/{key_index}/retirement`,
    ['operator_id', 'key_index'],
    'none',
    [],
    KEY_INDEX,
  ),
  listTagKeyJobs: get(`${OP}/tag-key-jobs`, ['operator_id'], [...PAGE]),
  // --- Mission 14e : 14 opérations de contracts/bff-operations.md ---
  createEvent: post(`${OP}/events`, ['operator_id']),
  updateEvent: postAs('PATCH', `${OP}/events/{event_id}`, ['operator_id', 'event_id']),
  getEventStatusConditions: get(
    `${OP}/events/{event_id}/status-conditions`,
    ['operator_id', 'event_id'],
    ['to'],
  ),
  transitionEventStatus: post(`${OP}/events/{event_id}/status-transitions`, [
    'operator_id',
    'event_id',
  ]),
  listEventClosingSteps: get(`${OP}/events/{event_id}/closing-steps`, ['operator_id', 'event_id']),
  previewEventClosingStep: {
    ...get(`${OP}/events/{event_id}/closing-steps/{step}/preview`, [
      'operator_id',
      'event_id',
      'step',
    ]),
    enumParams: { step: CLOSING_STEPS },
  },
  executeEventClosingStep: {
    ...post(
      `${OP}/events/{event_id}/closing-steps/{step}`,
      ['operator_id', 'event_id', 'step'],
      'none',
    ),
    enumParams: { step: CLOSING_STEPS },
  },
  getEventDeviceSyncStatus: get('/events/{event_id}/device-sync-status', ['event_id']),
  getEventOfflineRisk: get('/events/{event_id}/offline-risk', ['event_id']),
  getEventOfflinePolicy: get('/events/{event_id}/offline-policy', ['event_id']),
  setEventOfflinePolicy: postAs('PUT', '/events/{event_id}/offline-policy', ['event_id']),
  getDeviceOfflinePolicy: get('/devices/{device_id}/offline-policy', ['device_id']),
  setDeviceOfflinePolicy: postAs('PUT', '/devices/{device_id}/offline-policy', ['device_id']),
  getMerchant: get(`${OP}/merchants/{merchant_id}`, ['operator_id', 'merchant_id']),
  listUsers: get(`${OP}/users`, ['operator_id'], [...PAGE]),
  // --- Mission 14f : 26 opérations existantes du contrat + 5 nouvelles de contracts/bff-operations.md ---
  listMerchants: get(`${OP}/merchants`, ['operator_id'], [...PAGE]),
  createMerchant: post(`${OP}/merchants`, ['operator_id']),
  listParticipations: get(
    `${OP}/events/{event_id}/participations`,
    ['operator_id', 'event_id'],
    [...PAGE],
  ),
  createParticipation: post(`${OP}/events/{event_id}/participations`, ['operator_id', 'event_id']),
  listPointsOfSale: get(
    `${OP}/participations/{participation_id}/points-of-sale`,
    ['operator_id', 'participation_id'],
    [...PAGE],
  ),
  createPointOfSale: post(`${OP}/participations/{participation_id}/points-of-sale`, [
    'operator_id',
    'participation_id',
  ]),
  getCatalog: get('/points-of-sale/{pos_id}/catalog', ['pos_id']),
  // WP17 (T082) : version passée du catalogue ; `version` entier de 1 à 99999 (le contrat ne borne que le minimum ; STRICT_INT limite à 5 chiffres).
  getCatalogVersion: get(
    '/points-of-sale/{pos_id}/catalog/versions/{version}',
    ['pos_id', 'version'],
    [],
    { version: { min: 1, max: 99999 } },
  ),
  createCatalogCategory: post('/points-of-sale/{pos_id}/catalog/categories', ['pos_id']),
  createCatalogItem: post('/catalog-categories/{category_id}/items', ['category_id']),
  updateCatalogItem: postAs('PATCH', '/catalog-items/{item_id}', ['item_id']),
  updateCatalogCategory: postAs('PATCH', '/catalog-categories/{category_id}', ['category_id']),
  setCatalogPolicy: postAs('PUT', '/points-of-sale/{pos_id}/catalog-policy', ['pos_id']),
  // Le corps de la réponse porte le code d'enrôlement : jamais journalisé (log.ts n'a pas de champ corps).
  createDeviceEnrollmentCode: post('/device-enrollment-codes', []),
  listDeviceEnrollmentCodes: get('/device-enrollment-codes', [], ['event_id', ...PAGE]),
  createUser: post(`${OP}/users`, ['operator_id']),
  createStaffAccount: post(`${OP}/staff-accounts`, ['operator_id']),
  createStaffInvitation: post(`${OP}/staff-invitations`, ['operator_id']),
  sendUserInvitation: post(`${OP}/users/{user_id}/invitation`, ['operator_id', 'user_id'], 'none'),
  grantRole: post(`${OP}/users/{user_id}/role-assignments`, ['operator_id', 'user_id']),
  revokeRole: post(
    `${OP}/role-assignments/{assignment_id}/revoke`,
    ['operator_id', 'assignment_id'],
    'none',
  ),
  listMediaBatches: get(
    `${OP}/media-batches`,
    ['operator_id'],
    ['organizer_id', 'event_id', 'status', ...PAGE],
  ),
  createMediaBatch: post(`${OP}/media-batches`, ['operator_id']),
  setMediaBatchStatus: post(`${OP}/media-batches/{batch_id}/status`, ['operator_id', 'batch_id']),
  getMediaBatchInventory: get(`${OP}/media-batches/{batch_id}/inventory`, [
    'operator_id',
    'batch_id',
  ]),
  requestPayoutBatch: post('/ledgers/{ledger_id}/payout-batches/approval-requests', ['ledger_id']),
  confirmPayout: post('/payouts/{payout_id}/confirm', ['payout_id']),
  // Réponse text/csv : même traitement en flux borné que `exportAccounting`.
  exportPayoutBatch: {
    ...get('/ledgers/{ledger_id}/payout-batches/{approval_request_id}/export', [
      'ledger_id',
      'approval_request_id',
    ]),
    // ADR-424 : numéros et IBAN en clair, authentification récente exigée (garde du relais, puis de l'API).
    write: true,
    csv: true,
  },
  // ADR-422 : terminal révoqué seulement ; l'API juge (superviseur de l'événement, comptage à l'aveugle).
  countCashSession: post('/cash-sessions/{cash_session_id}/counts', ['cash_session_id']),
  closeCashSession: post('/cash-sessions/{cash_session_id}/close', ['cash_session_id'], 'none'),
  // Audit AU-2 (UX-051) : au back-office, l'annulation d'une vente est une demande à deux (`202`).
  reversePayment: post('/payments/{transaction_id}/reversal', ['transaction_id']),
  listVendors: get('/merchants/{merchant_id}/vendors', ['merchant_id'], ['status', ...PAGE]),
  createVendor: post('/merchants/{merchant_id}/vendors', ['merchant_id']),
  setVendorStatus: post('/vendors/{vendor_id}/status', ['vendor_id']),
  setVendorPosAccess: postAs('PUT', '/vendors/{vendor_id}/pos-access', ['vendor_id']),
  // Mission E (ADR-307, R-28) : réinitialisation sans corps ; le PIN tiré ou le code est dans la réponse seulement.
  setVendorPin: post('/vendors/{vendor_id}/pin', ['vendor_id'], 'none'),
  getOperatorDashboard: get(`${OP}/dashboard`, ['operator_id']),
  getOperatorAppLedger: get(`${OP}/app-ledger`, ['operator_id']),
  getOperatorEmailSettings: get(`${OP}/email-settings`, ['operator_id']),
  // Le corps de la requête porte le mot de passe SMTP : jamais journalisé.
  setOperatorEmailSettings: postAs('PUT', `${OP}/email-settings`, ['operator_id']),
  sendOperatorTestEmail: post(`${OP}/email-settings/test`, ['operator_id'], 'none'),
  // --- Mission 14h : quatre lectures (interfaces-lots.md §4) ---
  listMerchantEvents: get('/merchants/{merchant_id}/events', ['merchant_id'], ['status', ...PAGE]),
  listEventBlockedVendors: get('/events/{event_id}/blocked-vendors', ['event_id'], [...PAGE]),
  listAuditEvents: get(
    '/audit-events',
    [],
    ['from', 'to', 'actor_id', 'action', 'object_type', 'object_id', ...PAGE],
  ),
  getPlatformIdentitySettings: get('/platform/identity-settings', []),
  // Mission AL (ADR-434) : autorisation des comptes SMS des prestataires, `PLATFORM_ADMIN` reconnecté.
  getPlatformSmsPolicy: { ...get('/platform/sms-policy', []), recentAuthRead: true },
  setPlatformSmsPolicy: postAs('PUT', '/platform/sms-policy', []),
  // --- Mission 14i : seize opérations du personnel (interfaces-lots.md §4) ; les trois `DEVICE` n'y entrent pas ---
  listEventStandCalls: get('/events/{event_id}/stand-calls', ['event_id'], ['status', ...PAGE]),
  getStandCall: get('/stand-calls/{call_id}', ['call_id']),
  takeStandCall: post('/stand-calls/{call_id}/take', ['call_id'], 'none'),
  closeStandCall: post('/stand-calls/{call_id}/close', ['call_id']),
  listRoyaltyLines: get('/royalty-lines', [], ['status', 'operator_id', ...PAGE]),
  getRoyaltyLine: get('/royalty-lines/{line_id}', ['line_id']),
  validateRoyaltyLine: post('/royalty-lines/{line_id}/validate', ['line_id']),
  blockRoyaltyLine: post('/royalty-lines/{line_id}/block', ['line_id']),
  unblockRoyaltyLine: post('/royalty-lines/{line_id}/unblock', ['line_id'], 'none'),
  confirmRoyaltyPayment: post('/royalty-lines/{line_id}/confirm-payment', ['line_id']),
  contestRoyaltyLine: post('/royalty-lines/{line_id}/contest', ['line_id']),
  getRoyaltyContestDelay: get(`${OP}/royalty-contest-delay`, ['operator_id']),
  setRoyaltyContestDelay: postAs('PUT', `${OP}/royalty-contest-delay`, ['operator_id']),
  listClosedDays: get('/platform/closed-days', [], ['country_code', 'year']),
  addClosedDay: post('/platform/closed-days', []),
  // DELETE du contrat : reçue en POST sans corps, envoyée en DELETE (`upstream`).
  removeClosedDay: postAs(
    'DELETE',
    '/platform/closed-days/{closed_day_id}',
    ['closed_day_id'],
    'none',
  ),
  // --- Mission 14k : quatre opérations ajoutées au contrat (ADR-330) et douze relayées pour les écrans nouveaux ---
  listPlatformAdmins: get('/platform/admins', [], [...PAGE]),
  // Sans corps : le retrait se désigne par le chemin (réauthentification exigée par l'API, `write`).
  revokePlatformAdmin: post('/platform/admins/{assignment_id}/revoke', ['assignment_id'], 'none'),
  // Le contrat ne définit pas d'`Idempotency-Key` ici : écriture sous garde de réauthentification, sans clé.
  createPlatformAdmin: {
    method: 'POST',
    path: '/platform-admins',
    pathParams: [],
    query: [],
    write: true,
    body: 'json',
  },
  listKycVerifications: get('/kyc-verifications', [], ['event_id', 'status', ...PAGE]),
  listCashDeposits: get('/ledgers/{ledger_id}/cash-deposits', ['ledger_id'], ['status', ...PAGE]),
  requestCashDeposit: post('/ledgers/{ledger_id}/cash-deposits/approval-requests', ['ledger_id']),
  // Mission MU (ADR-429) : virement d'un PSP vers la banque, `PLATFORM_ADMIN` seul (jugé par l'API).
  listPspSettlements: get(
    '/ledgers/{ledger_id}/psp-settlements',
    ['ledger_id'],
    ['status', ...PAGE],
  ),
  requestPspSettlement: post('/ledgers/{ledger_id}/psp-settlements/approval-requests', [
    'ledger_id',
  ]),
  getDeskDebt: get('/ledgers/{ledger_id}/desk-debt', ['ledger_id']),
  // ADR-350 : même lecture, prestataire du chemin (seule voie ouverte à une personne de la plateforme).
  getOperatorDeskDebt: get('/operators/{operator_id}/ledgers/{ledger_id}/desk-debt', [
    'operator_id',
    'ledger_id',
  ]),
  requestWalletUnblock: post('/wallets/{wallet_id}/unblock/approval-requests', ['wallet_id']),
  requestDeskDebtWriteoff: post('/ledgers/{ledger_id}/desk-debt-writeoffs/approval-requests', [
    'ledger_id',
  ]),
  // Mission RS (ADR-351, ADR-413) : achats « Autre » (écarts, perte à deux) et versement unique de la plateforme.
  // Photo du reçu : image seulement (`image`, voir plus haut), réservée par l'API à l'organisateur et au prestataire.
  getOtherPaymentReceipt: {
    ...get('/other-payments/{other_payment_id}/receipt', ['other_payment_id']),
    image: true,
  },
  listOtherPaymentGaps: get('/ledgers/{ledger_id}/other-payments/gaps', ['ledger_id'], [...PAGE]),
  requestOtherPaymentLoss: post(
    '/ledgers/{ledger_id}/other-payments/{other_payment_id}/loss/approval-requests',
    ['ledger_id', 'other_payment_id'],
  ),
  // Mission PE (ADR-477) : pertes en vigueur, perte groupée et annulation, à deux.
  listOtherPaymentLosses: get(
    '/ledgers/{ledger_id}/other-payment-losses',
    ['ledger_id'],
    [...PAGE],
  ),
  requestOtherPaymentGroupLoss: post(
    '/ledgers/{ledger_id}/other-payment-losses/approval-requests',
    ['ledger_id'],
  ),
  requestOtherPaymentLossCancellation: post(
    '/ledgers/{ledger_id}/other-payment-losses/{loss_transaction_id}/cancellation/approval-requests',
    ['ledger_id', 'loss_transaction_id'],
  ),
  validatePayout: post('/payouts/{payout_id}/validation', ['payout_id'], 'none'),
  blockPayout: post('/payouts/{payout_id}/block', ['payout_id']),
  unblockPayout: post('/payouts/{payout_id}/unblock', ['payout_id'], 'none'),
  validatePayoutResult: post('/payouts/{payout_id}/result-validation', ['payout_id']),
  rejectPayoutResult: post('/payouts/{payout_id}/result/reject', ['payout_id']),
  listFeeRules: get(`${OP}/fee-rules`, ['operator_id'], ['scope_type', 'scope_id', ...PAGE]),
  createFeeRule: post(`${OP}/fee-rules`, ['operator_id']),
  replaceFeeRule: post(`${OP}/fee-rules/{fee_rule_id}/replacements`, [
    'operator_id',
    'fee_rule_id',
  ]),
  waiveSeqGap: post('/devices/{device_id}/seq-gaps/{seq}/waive', ['device_id', 'seq'], 'json', [], {
    seq: { min: 1, max: 9007199254740991 },
  }),
  // Le corps est le journal exporté du terminal, relayé tel quel (jamais modifié) ; plafond JSON propre à cette opération : 256 Kio (les autres : 16 Kio).
  importDeviceJournal: {
    ...post('/devices/{device_id}/journal-imports', ['device_id']),
    maxBodyBytes: 256 * 1024,
  },
  getDeviceJournalImport: get('/devices/{device_id}/journal-imports/{import_id}', [
    'device_id',
    'import_id',
  ]),
  getEventPspSelections: get('/events/{event_id}/psp-selections', ['event_id']),
  // PUT du contrat : reçue en POST, envoyée en PUT (`upstream`) ; `method` est une énumération du contrat.
  setEventPspSelection: {
    ...postAs('PUT', '/events/{event_id}/psp-selections/{method}', ['event_id', 'method']),
    enumParams: { method: ['WAVE', 'ORANGE_MONEY', 'CARD'] },
  },
  // --- Mission 14m : dix-sept opérations du personnel ajoutées au contrat (ADR-332) ; les deux `DEVICE` n'y entrent pas ---
  // Mission RE (FR-018) : liste des corrections de recharges en espèces.
  listCashTopupCorrections: get(
    '/events/{event_id}/cash-topup-corrections',
    ['event_id'],
    ['cashier_id', 'supervisor_id', 'from', 'to', ...PAGE],
  ),
  listEventSaleReversalRequests: get(
    '/events/{event_id}/sale-reversal-requests',
    ['event_id'],
    ['status', ...PAGE],
  ),
  validateSaleReversalRequest: post(
    '/sale-reversal-requests/{request_id}/validate',
    ['request_id'],
    'none',
  ),
  refuseSaleReversalRequest: post('/sale-reversal-requests/{request_id}/refuse', ['request_id']),
  listBlockedAppWallets: get(`${OP}/blocked-wallets`, ['operator_id'], [...PAGE]),
  listStaffNotifications: get('/staff/me/notifications', [], [...PAGE]),
  getStaffNotificationUnreadCount: get('/staff/me/notifications/unread-count', []),
  markStaffNotificationRead: post(
    '/staff/me/notifications/{notification_id}/read',
    ['notification_id'],
    'none',
  ),
  getOperatorSmsAccount: get(`${OP}/sms-account`, ['operator_id']),
  // Le corps de la requête porte le secret du fournisseur de SMS : jamais journalisé.
  setOperatorSmsAccount: postAs('PUT', `${OP}/sms-account`, ['operator_id']),
  setOperatorSmsAccountState: postAs('PUT', `${OP}/sms-account/state`, ['operator_id']),
  testOperatorSmsAccount: post(`${OP}/sms-account/test`, ['operator_id'], 'none'),
  listMerchantPayouts: get('/merchants/{merchant_id}/payouts', ['merchant_id'], [...PAGE]),
  listMerchantAdmins: get('/merchants/{merchant_id}/admins', ['merchant_id'], [...PAGE]),
  // MCH-08 (mission AU, WP16, ADR-380) : le MERCHANT_ADMIN invite, relance et retire les administrateurs de son commerçant.
  inviteMerchantAdmin: post('/merchants/{merchant_id}/admins', ['merchant_id']),
  resendMerchantAdminInvitation: post(
    '/merchants/{merchant_id}/admins/{assignment_id}/invitation',
    ['merchant_id', 'assignment_id'],
    'none',
  ),
  removeMerchantAdmin: post(
    '/merchants/{merchant_id}/admins/{assignment_id}/remove',
    ['merchant_id', 'assignment_id'],
    'none',
  ),
  getPlatformOverview: get('/platform/overview', []),
  getEventSuspenseBalance: get('/events/{event_id}/suspense-balance', ['event_id']),
  // Lecture croisée : réauthentification récente exigée (garde du relais, `write`), motif relayé en en-tête.
  listOperatorAuditEvents: {
    ...get(
      `${OP}/audit-events`,
      ['operator_id'],
      ['from', 'to', 'actor_id', 'action', 'object_type', 'object_id', ...PAGE],
    ),
    write: true,
    auditReason: true,
  },
  // Réponse : code d'activation du caissier, affiché une fois ; jamais mis en cache ni journalisé (log.ts n'a pas de
  // champ corps ; `cache-control: no-store` posé par le relais sur toute réponse).
  resendCashierAccess: post(
    `${OP}/users/{user_id}/cashier-access`,
    ['operator_id', 'user_id'],
    'none',
  ),
  // Mission E (personnel et droits) : cinq opérations de l'écran Utilisateurs. Aucun secret ni PIN ici ; les cinq
  // opérations du terminal (`activateCashier`, `createStaffSession`, `createApprovalToken`, `activateVendor`,
  // `changeVendorPin`) n'entrent PAS au relais (terminal seul, interfaces.md 1.2).
  getUser: get(`${OP}/users/{user_id}`, ['operator_id', 'user_id']),
  disableUser: post(`${OP}/users/{user_id}/disable`, ['operator_id', 'user_id'], 'none'),
  enableUser: post(`${OP}/users/{user_id}/enable`, ['operator_id', 'user_id'], 'none'),
  unlockVendor: post('/vendors/{vendor_id}/unlock', ['vendor_id'], 'none'),
  unlockCashier: post('/cashiers/{cashier_id}/unlock', ['cashier_id'], 'none'),
  // Mission K, profil de l'utilisateur : 16 opérations (les 7 du festivalier `/me/*` ne sont pas relayées).
  // Aucune donnée du profil dans une URL : seuls des identifiants opaques en chemin ; `log.ts` n'a aucun champ corps.
  getMyStaffUserProfile: get('/staff/me/profile', []),
  putMyStaffUserProfile: postAs('PUT', '/staff/me/profile', []),
  // Corps : `{ media_type, data_base64 }` (≤ 2 Mio d'image, donc ≤ 3 Mio en base64) ; jamais journalisé ni mis en cache.
  putMyStaffProfilePhoto: {
    ...postAs('PUT', '/staff/me/profile/photo', []),
    maxBodyBytes: 3_145_728,
  },
  getMyStaffProfilePhoto: get('/staff/me/profile/photo', []),
  deleteMyStaffProfilePhoto: postAs('DELETE', '/staff/me/profile/photo', [], 'none'),
  requestStaffPhoneVerification: post('/staff/me/phone-verification', []),
  confirmStaffPhoneVerification: post('/staff/me/phone-verification/confirm', []),
  // Lectures nominatives par le support : chaque lecture est journalisée par l'API (PROFILE_VIEWED).
  getCustomerUserProfile: get('/customers/{customer_id}/profile', ['customer_id']),
  getCustomerUserProfilePhoto: get('/customers/{customer_id}/profile/photo', ['customer_id']),
  getStaffUserProfile: get('/users/{user_id}/profile', ['user_id']),
  getStaffUserProfilePhoto: get('/users/{user_id}/profile/photo', ['user_id']),
  getOperatorCustomerUserProfile: get(`${OP}/customers/{customer_id}/profile`, [
    'operator_id',
    'customer_id',
  ]),
  getOperatorCustomerUserProfilePhoto: get(`${OP}/customers/{customer_id}/profile/photo`, [
    'operator_id',
    'customer_id',
  ]),
  getOperatorStaffUserProfile: get(`${OP}/users/{user_id}/profile`, ['operator_id', 'user_id']),
  getOperatorStaffUserProfilePhoto: get(`${OP}/users/{user_id}/profile/photo`, [
    'operator_id',
    'user_id',
  ]),
  // --- Mission 14o (ADR-409) : graphes d'un événement ---
  getEventActivityChart: get(
    '/events/{event_id}/charts/activity',
    ['event_id'],
    [...CHART_PERIOD, 'granularity', 'merchant_id'],
  ),
  getEventRankingsChart: get('/events/{event_id}/charts/rankings', ['event_id'], [...CHART_PERIOD]),
  getEventTopupsChart: get('/events/{event_id}/charts/topups', ['event_id'], [...CHART_PERIOD]),
  getEventFieldChart: get('/events/{event_id}/charts/field', ['event_id'], [...CHART_PERIOD]),
  getEventAudienceStats: get('/events/{event_id}/audience-stats', ['event_id']),
  // --- Mission AU, WP06 : 27 opérations du contrat (25 de interfaces.md §1 + `getOfflineCeiling` et `getOrganizerOfflinePolicy`), relayées avant tout écran. Le relais ne juge
  // d'aucun droit. `202` (demande à deux) relayé tel quel pour les écritures qui le déclarent. ---
  getOfflineCeiling: get(`${OP}/offline-ceiling`, ['operator_id']),
  getOrganizerOfflinePolicy: get('/organizers/{organizer_id}/offline-policy', ['organizer_id']),
  setOfflineCeiling: postAs('PUT', `${OP}/offline-ceiling`, ['operator_id']),
  setOrganizerOfflinePolicy: postAs('PUT', '/organizers/{organizer_id}/offline-policy', [
    'organizer_id',
  ]),
  updateOperator: postAs('PATCH', OP, ['operator_id']),
  updateOrganizer: postAs('PATCH', `${OP}/organizers/{organizer_id}`, [
    'operator_id',
    'organizer_id',
  ]),
  updateMerchant: postAs('PATCH', `${OP}/merchants/{merchant_id}`, ['operator_id', 'merchant_id']),
  getParticipation: get(`${OP}/participations/{participation_id}`, [
    'operator_id',
    'participation_id',
  ]),
  updateParticipation: postAs('PATCH', `${OP}/participations/{participation_id}`, [
    'operator_id',
    'participation_id',
  ]),
  getPointOfSale: get(`${OP}/points-of-sale/{pos_id}`, ['operator_id', 'pos_id']),
  renamePointOfSale: postAs('PATCH', `${OP}/points-of-sale/{pos_id}`, ['operator_id', 'pos_id']),
  listPlatformFeeRules: get(`${OP}/platform-fee-rules`, ['operator_id'], [...PAGE]),
  createPlatformFeeRule: post(`${OP}/platform-fee-rules`, ['operator_id']),
  // Le contrat ne définit pas d'`Idempotency-Key` pour ces deux-ci ; chemin à deux textes libres (`textParams`).
  upsertPhoneModel: {
    ...writeAsNoKey(
      'PUT',
      '/phone-models/{manufacturer}/{model}',
      ['manufacturer', 'model'],
      'json',
    ),
    textParams: PHONE_MODEL_TEXT,
  },
  deletePhoneModel: {
    ...writeAsNoKey(
      'DELETE',
      '/phone-models/{manufacturer}/{model}',
      ['manufacturer', 'model'],
      'none',
    ),
    textParams: PHONE_MODEL_TEXT,
  },
  listAccountMappings: get(`${OP}/account-mappings`, ['operator_id'], ['entity_party_id', ...PAGE]),
  createAccountMappingVersion: post(`${OP}/account-mappings`, ['operator_id']),
  retryTagKeyJob: post(`${OP}/tag-key-jobs/{job_id}/retry`, ['operator_id', 'job_id'], 'none'),
  listTagKeyCheckRuns: get(`${OP}/tag-key-check-runs`, ['operator_id'], [...PAGE]),
  getOperatorPayoutJustification: get(
    '/ledgers/{ledger_id}/operator-payout-justification',
    ['ledger_id'],
    ['payout_id'],
  ),
  updateMediaBatch: postAs('PATCH', `${OP}/media-batches/{batch_id}`, ['operator_id', 'batch_id']),
  // Réponse secrète (A11) : codes de rattachement ; jamais journalisée (log.ts sans corps), `cache-control: no-store`.
  issueClaimCodeOrder: post(
    `${OP}/media-batches/{batch_id}/claim-code-order`,
    ['operator_id', 'batch_id'],
    'none',
  ),
  importClaimCodeAssociations: post(
    `${OP}/media-batches/{batch_id}/claim-code-associations`,
    ['operator_id', 'batch_id'],
    'csv',
  ),
  catchUpBatchPreload: post(
    `${OP}/media-batches/{batch_id}/preload-catchup`,
    ['operator_id', 'batch_id'],
    'none',
  ),
  getPayment: get('/payments/{transaction_id}', ['transaction_id']),
  getPspTopup: get('/topups/psp/{topup_id}', ['topup_id']),
  getVendor: get('/vendors/{vendor_id}', ['vendor_id']),
} as const satisfies Record<string, BffOperation>;

export type BffOperationId = keyof typeof BFF_OPERATIONS;

/** Opération de la liste, ou undefined (les noms hérités d'Object comme `constructor` sont exclus). */
export function findOperation(name: string): BffOperation | undefined {
  return Object.hasOwn(BFF_OPERATIONS, name)
    ? (BFF_OPERATIONS as Record<string, BffOperation>)[name]
    : undefined;
}
