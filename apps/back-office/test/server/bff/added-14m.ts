/**
 * Les 18 ajouts (17 + `requestWalletUnblock`, oubliée par WP01) de la mission 14m au relais (liste en dur : nom, méthode du contrat, chemin) : les dix-sept opérations
 * du personnel ajoutées au contrat (ADR-332). Les deux opérations du terminal (`DEVICE`) n'entrent pas au relais.
 */
export const ADDED_14M = [
  ['listEventSaleReversalRequests', 'GET', '/events/{event_id}/sale-reversal-requests'],
  ['validateSaleReversalRequest', 'POST', '/sale-reversal-requests/{request_id}/validate'],
  ['refuseSaleReversalRequest', 'POST', '/sale-reversal-requests/{request_id}/refuse'],
  ['listBlockedAppWallets', 'GET', '/operators/{operator_id}/blocked-wallets'],
  ['listStaffNotifications', 'GET', '/staff/me/notifications'],
  ['getStaffNotificationUnreadCount', 'GET', '/staff/me/notifications/unread-count'],
  ['markStaffNotificationRead', 'POST', '/staff/me/notifications/{notification_id}/read'],
  ['getOperatorSmsAccount', 'GET', '/operators/{operator_id}/sms-account'],
  ['setOperatorSmsAccount', 'PUT', '/operators/{operator_id}/sms-account'],
  ['setOperatorSmsAccountState', 'PUT', '/operators/{operator_id}/sms-account/state'],
  ['testOperatorSmsAccount', 'POST', '/operators/{operator_id}/sms-account/test'],
  ['listMerchantPayouts', 'GET', '/merchants/{merchant_id}/payouts'],
  ['listMerchantAdmins', 'GET', '/merchants/{merchant_id}/admins'],
  ['getPlatformOverview', 'GET', '/platform/overview'],
  ['getEventSuspenseBalance', 'GET', '/events/{event_id}/suspense-balance'],
  ['listOperatorAuditEvents', 'GET', '/operators/{operator_id}/audit-events'],
  ['resendCashierAccess', 'POST', '/operators/{operator_id}/users/{user_id}/cashier-access'],
  ['requestWalletUnblock', 'POST', '/wallets/{wallet_id}/unblock/approval-requests'],
] as const;
