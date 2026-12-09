/**
 * Les 4 ajouts de la mission 14h (liste en dur : nom, méthode envoyée à l'API, chemin) : quatre lectures nouvelles du
 * contrat (`kitty-specs/back-office-ajouts-contrat-01M99TK8/contracts/interfaces-lots.md` §4).
 */
export const ADDED_14H = [
  ['listMerchantEvents', 'GET', '/merchants/{merchant_id}/events'],
  ['listEventBlockedVendors', 'GET', '/events/{event_id}/blocked-vendors'],
  ['listAuditEvents', 'GET', '/audit-events'],
  ['getPlatformIdentitySettings', 'GET', '/platform/identity-settings'],
] as const;
