// Opérations de la mission RE, listes figées : écartées des balayages qui les prouvent ailleurs.

/**
 * Routes du festivalier servies par WP06 (ADR-476), liste figée : écartées des balayages du personnel et du terminal.
 * Preuve d'isolement : `customer-app/notifications.spec.ts` (autre compte, autre prestataire : liste vide, 404 neutre).
 */
export const MISSION_RE_CUSTOMER_OPERATIONS: readonly string[] = [
  'listMyNotifications',
  'getMyNotificationUnreadCount',
  'markMyNotificationRead',
  'registerMyPushToken',
  'deleteMyPushToken',
];

/**
 * Opérations de la mission RE servies, hors balayage des bracelets (`media-isolation`) : liste des corrections,
 * balayée par `backoffice-isolation` (cas `mission-re.cases.ts`) et la matrice `x-roles` (WP07).
 */
export const MISSION_RE_LIST_OPERATIONS: readonly string[] = ['listCashTopupCorrections'];
