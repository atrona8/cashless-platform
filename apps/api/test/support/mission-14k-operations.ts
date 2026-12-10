// Liste FIGÉE des deux lectures du back-office ajoutées par la mission 14k (WP04, ADR-330) et balayées par
// `integration/end-to-end/backoffice-isolation.spec.ts` (cas dans `backoffice-isolation-cases/`, en plus des listes
// de 11b, 14h et 14i, dont les gardes d'effectif restent entières). Les deux opérations de la plateforme
// (`listPlatformAdmins`, `revokePlatformAdmin`) n'ont pas de donnée d'un prestataire : leur preuve est
// `integration/identity/platform-admins-14k.spec.ts` et la matrice `x-roles`.
export const MISSION_14K_OPERATIONS: readonly string[] = [
  'listKycVerifications',
  'listCashDeposits',
];

/** Les deux opérations de la plateforme ajoutées par la 14k (preuve : `platform-admins-14k.spec.ts`, `x-roles`). */
export const MISSION_14K_PLATFORM_OPERATIONS: readonly string[] = [
  'listPlatformAdmins',
  'revokePlatformAdmin',
];

/**
 * Les quatre opérations ajoutées au contrat par la 14k, écartées des balayages des missions antérieures dont le motif
 * de chemin les attrape (`media-isolation`, `topup-isolation`) : chacune a sa preuve dédiée ci-dessus.
 */
export const MISSION_14K_CONTRACT_OPERATIONS: readonly string[] = [
  ...MISSION_14K_OPERATIONS,
  ...MISSION_14K_PLATFORM_OPERATIONS,
];
