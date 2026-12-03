// Sécurité : liste fermée des 24 opérations relayées vers l'API (R-05, C-001) ; tout le reste rend 404.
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
  /** Transmet `Idempotency-Key` (classifyAnomaly seulement). */
  idempotent?: true;
  /** Peut rendre text/csv. */
  csv?: true;
}

const OP = '/operators/{operator_id}';
const PAGE = ['cursor', 'limit'] as const;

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
} as const satisfies Record<string, BffOperation>;

export type BffOperationId = keyof typeof BFF_OPERATIONS;

/** Opération de la liste, ou undefined (les noms hérités d'Object comme `constructor` sont exclus). */
export function findOperation(name: string): BffOperation | undefined {
  return Object.hasOwn(BFF_OPERATIONS, name)
    ? (BFF_OPERATIONS as Record<string, BffOperation>)[name]
    : undefined;
}
