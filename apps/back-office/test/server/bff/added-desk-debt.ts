/** Dette du guichet lue par le prestataire du chemin (décision du porteur du 11/12/2026, ADR-350) : lecture sans garde. */
export const ADDED_DESK_DEBT = [
  ['getOperatorDeskDebt', 'GET', '/operators/{operator_id}/ledgers/{ledger_id}/desk-debt'],
] as const;
