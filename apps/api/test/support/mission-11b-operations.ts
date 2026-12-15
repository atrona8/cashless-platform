// Liste FIGÉE des 11 opérations ajoutées au contrat par la mission routes-backoffice (11b ;
// `kitty-specs/routes-backoffice-01M86KT6/interfaces.md` §3, validé le 24/11/2026). Les balayages d'isolation des
// missions antérieures (`media-isolation`) les écartent de leur sélection par le contrat ; elles ont leur propre
// balayage : `integration/end-to-end/backoffice-isolation.spec.ts`, qui exige un cas du registre pour chaque
// opération SERVIE par l'application, et dont un test de garde échoue si cette liste s'écarte du contrat.
export const MISSION_11B_OPERATIONS: readonly string[] = [
  'getStaffProfile',
  'listEventSales',
  'getSale',
  'listAnomalies',
  'classifyAnomaly',
  'searchMedia',
  'getWalletOverview',
  'searchCustomerByPhone',
  'listPhoneModels',
  'upsertPhoneModel',
  'deletePhoneModel',
];

// Mission E (personnel et droits, WP14) : opérations de PERSONNE ajoutées ou modifiées par la mission, balayées par
// `backoffice-isolation.spec.ts` (`backoffice-isolation-cases/mission-e.cases.ts`). Les cinq opérations de TERMINAL de la
// mission (`activateCashier`, `createStaffSession`, `createApprovalToken`, `activateVendor`, `changeVendorPin`) ne sont
// PAS du back-office : le balayage d'une personne ne les atteint pas ; leurs preuves sont `device-auth-matrix`
// (`device-auth-cases/staff-login.cases.ts` : preuves de terminal des cinq), `payment-isolation` (vendeurs) et
// `staff-login-journey`. Liste figée, tenue à la main.
export const MISSION_E_STAFF_OPERATIONS: readonly string[] = [
  'getUser',
  'disableUser',
  'enableUser',
  'unlockCashier',
  'unlockVendor',
];
