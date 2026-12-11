/** Création du compte de connexion du personnel (décision du porteur du 10/12/2026) : écriture sous garde, idempotente. */
export const ADDED_STAFF_ACCOUNT = [
  ['createStaffAccount', 'POST', '/operators/{operator_id}/staff-accounts'],
] as const;
