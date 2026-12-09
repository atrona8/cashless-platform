// Liste FIGÉE des deux lectures du back-office ajoutées par la mission 14k (WP04, ADR-330) et balayées par
// `integration/end-to-end/backoffice-isolation.spec.ts` (cas dans `backoffice-isolation-cases/`, en plus des listes
// de 11b, 14h et 14i, dont les gardes d'effectif restent entières). Les deux opérations de la plateforme
// (`listPlatformAdmins`, `revokePlatformAdmin`) n'ont pas de donnée d'un prestataire : leur preuve est
// `integration/identity/platform-admins-14k.spec.ts` et la matrice `x-roles`.
export const MISSION_14K_OPERATIONS: readonly string[] = [
  'listKycVerifications',
  'listCashDeposits',
];
