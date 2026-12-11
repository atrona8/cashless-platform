/** Dépôt du secret d'un PSP dans le coffre (décision du porteur du 11/12/2026, ADR-348) : écriture sous garde, idempotente. */
export const ADDED_PSP_SECRET = [
  ['storePspSecret', 'POST', '/organizers/{organizer_id}/psp-secrets'],
] as const;
