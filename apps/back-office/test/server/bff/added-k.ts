/** Les 16 ajouts de la mission K (profil de l'utilisateur) au relais : nom, méthode du contrat, chemin. */
export const ADDED_K = [
  ['getMyStaffUserProfile', 'GET', '/staff/me/profile'],
  ['putMyStaffUserProfile', 'PUT', '/staff/me/profile'],
  ['putMyStaffProfilePhoto', 'PUT', '/staff/me/profile/photo'],
  ['getMyStaffProfilePhoto', 'GET', '/staff/me/profile/photo'],
  ['deleteMyStaffProfilePhoto', 'DELETE', '/staff/me/profile/photo'],
  ['requestStaffPhoneVerification', 'POST', '/staff/me/phone-verification'],
  ['confirmStaffPhoneVerification', 'POST', '/staff/me/phone-verification/confirm'],
  ['getCustomerUserProfile', 'GET', '/customers/{customer_id}/profile'],
  ['getCustomerUserProfilePhoto', 'GET', '/customers/{customer_id}/profile/photo'],
  ['getStaffUserProfile', 'GET', '/users/{user_id}/profile'],
  ['getStaffUserProfilePhoto', 'GET', '/users/{user_id}/profile/photo'],
  [
    'getOperatorCustomerUserProfile',
    'GET',
    '/operators/{operator_id}/customers/{customer_id}/profile',
  ],
  [
    'getOperatorCustomerUserProfilePhoto',
    'GET',
    '/operators/{operator_id}/customers/{customer_id}/profile/photo',
  ],
  ['getOperatorStaffUserProfile', 'GET', '/operators/{operator_id}/users/{user_id}/profile'],
  [
    'getOperatorStaffUserProfilePhoto',
    'GET',
    '/operators/{operator_id}/users/{user_id}/profile/photo',
  ],
  ['getEventAudienceStats', 'GET', '/events/{event_id}/audience-stats'],
] as const;
