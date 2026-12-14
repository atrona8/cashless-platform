/**
 * Les 5 ajouts de la mission E (personnel et droits, interfaces.md 1.1 et 1.2) au relais : nom, méthode du contrat,
 * chemin. Les cinq opérations du terminal (`activateCashier`, `createStaffSession`, `createApprovalToken`,
 * `activateVendor`, `changeVendorPin`) n'entrent pas au relais.
 */
export const ADDED_E = [
  ['getUser', 'GET', '/operators/{operator_id}/users/{user_id}'],
  ['disableUser', 'POST', '/operators/{operator_id}/users/{user_id}/disable'],
  ['enableUser', 'POST', '/operators/{operator_id}/users/{user_id}/enable'],
  ['unlockVendor', 'POST', '/vendors/{vendor_id}/unlock'],
  ['unlockCashier', 'POST', '/cashiers/{cashier_id}/unlock'],
] as const;

/** Opérations du terminal seul : jamais relayées par le back-office. */
export const TERMINAL_ONLY_E = [
  'activateCashier',
  'createStaffSession',
  'createApprovalToken',
  'activateVendor',
  'changeVendorPin',
] as const;
