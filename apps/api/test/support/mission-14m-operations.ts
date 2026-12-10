// Listes FIGÉES des 19 opérations ajoutées au contrat par la mission 14m (WP01, ADR-332), partagées par les balayages
// d'isolement et la matrice `x-roles`. Chaque lot d'API dépose ses cas dans
// `integration/end-to-end/backoffice-isolation-cases/<lot>-14m.cases.ts` et
// `integration/end-to-end/x-roles-cases/<lot>-14m.cases.ts` (les registres lisent le dossier) ; une opération SERVIE
// sans cas fait échouer le balayage, une opération pas encore servie est sautée et nommée.

/**
 * Les 15 opérations du personnel balayées par `backoffice-isolation.spec.ts` : appelées sur les objets d'un autre
 * prestataire par son personnel, refus attendu (403 ou 404), aucune donnée dans la réponse.
 */
export const MISSION_14M_STAFF_OPERATIONS: readonly string[] = [
  'listEventSaleReversalRequests',
  'validateSaleReversalRequest',
  'refuseSaleReversalRequest',
  'listBlockedAppWallets',
  'listStaffNotifications',
  'getStaffNotificationUnreadCount',
  'markStaffNotificationRead',
  'getOperatorSmsAccount',
  'setOperatorSmsAccount',
  'setOperatorSmsAccountState',
  'testOperatorSmsAccount',
  'listMerchantPayouts',
  'listMerchantAdmins',
  'getEventSuspenseBalance',
  'resendCashierAccess',
];

/** Les deux opérations du terminal (`DEVICE`) : cas dans les balayages du terminal, lot WP03. */
export const MISSION_14M_DEVICE_OPERATIONS: readonly string[] = [
  'createSaleReversalRequest',
  'listDeviceSaleReversalRequests',
];

/**
 * Les deux opérations de la plateforme sans objet d'un prestataire à viser par un autre : preuves dédiées (WP08 :
 * `getPlatformOverview` ; WP09 : `listOperatorAuditEvents`) et matrice `x-roles`.
 */
export const MISSION_14M_PLATFORM_OPERATIONS: readonly string[] = [
  'getPlatformOverview',
  'listOperatorAuditEvents',
];

/**
 * Les 19 opérations ajoutées au contrat par la 14m, écartées des balayages des missions antérieures dont le motif de
 * chemin les attrape (`media-`, `topup-`, `payment-`, `configuration-isolation`) : chacune a sa preuve dédiée.
 */
export const MISSION_14M_CONTRACT_OPERATIONS: readonly string[] = [
  ...MISSION_14M_STAFF_OPERATIONS,
  ...MISSION_14M_DEVICE_OPERATIONS,
  ...MISSION_14M_PLATFORM_OPERATIONS,
];
