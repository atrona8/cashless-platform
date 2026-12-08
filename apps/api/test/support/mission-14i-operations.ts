// Liste FIGÉE des opérations que la mission back-office-appels-redevance (14i) a ajoutées au contrat
// (`kitty-specs/back-office-appels-redevance-01M9ATR7/contracts/interfaces-lots.md` §1) : 19 opérations, dont 3 du
// terminal (`DEVICE`). Les 16 du personnel sont balayées par `backoffice-isolation.spec.ts` (une route non servie est
// sautée et nommée ; dès qu'elle est servie, son cas d'isolement est exigé, `<lot>.cases.ts` du lot WP03 à WP05). Les
// balayages des missions antérieures (`media-`, `configuration-`, `payment-isolation`) les écartent : chacune a son
// cas dédié, jamais une simple exclusion. Les trois opérations `DEVICE` ont leurs cas dans les balayages du terminal.
export const MISSION_14I_DEVICE_OPERATIONS: readonly string[] = [
  'createStandCall',
  'getCurrentStandCall',
  'cancelStandCall',
];

/** Les 16 opérations du personnel (relais du back-office : 123 → 139). */
export const MISSION_14I_STAFF_OPERATIONS: readonly string[] = [
  // Appels des stands : lectures (SUPERVISOR, ORGANIZER_ADMIN, OPERATOR_ADMIN) et première écriture du superviseur.
  'listEventStandCalls',
  'getStandCall',
  'takeStandCall',
  'closeStandCall',
  // Redevance (PLATFORM_ADMIN, OPERATOR_ADMIN) et délai de contestation.
  'listRoyaltyLines',
  'getRoyaltyLine',
  'validateRoyaltyLine',
  'blockRoyaltyLine',
  'unblockRoyaltyLine',
  'confirmRoyaltyPayment',
  'contestRoyaltyLine',
  'getRoyaltyContestDelay',
  'setRoyaltyContestDelay',
  // Jours fermés (PLATFORM_ADMIN).
  'listClosedDays',
  'addClosedDay',
  'removeClosedDay',
];

export const MISSION_14I_OPERATIONS: readonly string[] = [
  ...MISSION_14I_DEVICE_OPERATIONS,
  ...MISSION_14I_STAFF_OPERATIONS,
];
