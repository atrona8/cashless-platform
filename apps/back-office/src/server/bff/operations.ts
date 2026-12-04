// Sécurité : liste fermée des 51 opérations relayées vers l'API (R-05, C-001) ; tout le reste rend 404.
// Le relais ne juge d'aucun droit (NFR-002) : l'API juge. À faire relire par une personne.

export interface BffOperation {
  method: 'GET' | 'POST';
  /** Chemin du contrat sans /v1. */
  path: string;
  /** Noms du contrat ; valeur UUID sauf si listée dans `enumParams`. */
  pathParams: readonly string[];
  enumParams?: Record<string, readonly string[]>;
  /** Paramètres de requête admis (les autres sont ignorés). */
  query: readonly string[];
  /** Transmet `Idempotency-Key` ; la clé est alors obligatoire. */
  idempotent?: true;
  /** Écriture : soumise à la garde de l'authentification récente (NFR-003), avant toute lecture du corps. */
  write?: true;
  /** Corps de la requête (POST) : `json` par défaut (≤ 16 Kio), `csv` (≤ 1 Mio), `none` (aucun). */
  body?: 'json' | 'csv' | 'none';
  /** Peut rendre text/csv. */
  csv?: true;
}

const OP = '/operators/{operator_id}';
const PAGE = ['cursor', 'limit'] as const;

/** Écriture du second lot : POST avec clé d'idempotence obligatoire, sous la garde de réauthentification. */
function post(
  path: string,
  pathParams: readonly string[],
  body: 'json' | 'csv' | 'none' = 'json',
  query: readonly string[] = [],
) {
  return {
    method: 'POST',
    path,
    pathParams,
    query,
    idempotent: true,
    write: true,
    body,
  } as const satisfies BffOperation;
}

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
} as const satisfies Record<string, BffOperation>;

export type BffOperationId = keyof typeof BFF_OPERATIONS;

/** Opération de la liste, ou undefined (les noms hérités d'Object comme `constructor` sont exclus). */
export function findOperation(name: string): BffOperation | undefined {
  return Object.hasOwn(BFF_OPERATIONS, name)
    ? (BFF_OPERATIONS as Record<string, BffOperation>)[name]
    : undefined;
}
