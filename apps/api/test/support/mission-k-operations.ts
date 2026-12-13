// Les 23 opérations ajoutées au contrat par la mission K (profil de l'utilisateur ; WP04), en liste
// FIGÉE (consigne du CLAUDE.md : ne pas toucher aux listes des autres missions). `x-roles-matrix`
// joue les 23 (cas dans `x-roles-cases/profile.cases.ts`) ; `backoffice-isolation` balaie les 9
// lectures du personnel ou du support (cas dans `backoffice-isolation-cases/profile.cases.ts`). Les
// 14 autres (`/me/*`, `/staff/me/*`) ne désignent aucun objet d'un autre compte : leur preuve
// d'isolement est `integration/profile/self` et `phone`.

/** 7 opérations du festivalier (`/me/*`), jeton de festivalier. */
export const MISSION_K_CUSTOMER_OPERATIONS: readonly string[] = [
  'getMyProfile',
  'putMyProfile',
  'getMyProfilePhoto',
  'putMyProfilePhoto',
  'deleteMyProfilePhoto',
  'requestMyPhoneChange',
  'confirmMyPhoneChange',
];

/** 7 opérations de la personne du personnel sur son propre profil (`/staff/me/*`). */
export const MISSION_K_STAFF_SELF_OPERATIONS: readonly string[] = [
  'getMyStaffUserProfile',
  'putMyStaffUserProfile',
  'getMyStaffProfilePhoto',
  'putMyStaffProfilePhoto',
  'deleteMyStaffProfilePhoto',
  'requestStaffPhoneVerification',
  'confirmStaffPhoneVerification',
];

/**
 * 9 lectures désignant le compte d'autrui ou un événement : balayées par l'isolement entre
 * prestataires.
 */
export const MISSION_K_SWEPT_OPERATIONS: readonly string[] = [
  'getCustomerUserProfile',
  'getStaffUserProfile',
  'getCustomerUserProfilePhoto',
  'getStaffUserProfilePhoto',
  'getOperatorCustomerUserProfile',
  'getOperatorStaffUserProfile',
  'getOperatorCustomerUserProfilePhoto',
  'getOperatorStaffUserProfilePhoto',
  'getEventAudienceStats',
];

export const MISSION_K_OPERATIONS: readonly string[] = [
  ...MISSION_K_CUSTOMER_OPERATIONS,
  ...MISSION_K_STAFF_SELF_OPERATIONS,
  ...MISSION_K_SWEPT_OPERATIONS,
];
