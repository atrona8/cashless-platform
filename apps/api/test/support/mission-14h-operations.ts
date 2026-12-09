// Liste FIGÉE des opérations dont la mission back-office-ajouts-contrat (14h) a ajouté ou élargi la lecture
// (`kitty-specs/back-office-ajouts-contrat-01M99TK8/contracts/interfaces-lots.md`). Elles ont leur cas dans le registre
// `integration/end-to-end/backoffice-isolation-cases/` (un fichier `<lot>.cases.ts` par lot) et sont balayées par
// `backoffice-isolation.spec.ts`, en plus des 11 de `mission-11b-operations.ts` (liste inchangée : sa garde
// d'effectif reste). Les balayages des missions antérieures (`media-isolation`) écartent de leur sélection par le
// contrat celles qui portent un `x-process` : chacune a donc un cas d'isolement dédié, jamais une simple exclusion.
export const MISSION_14H_OPERATIONS: readonly string[] = [
  // Quatre lectures nouvelles.
  'listMerchantEvents',
  'listEventBlockedVendors',
  'listAuditEvents',
  'getPlatformIdentitySettings',
  // Droit élargi : SUPERVISOR, lecture bornée à l'événement de son affectation.
  'listDevices',
  'getDevice',
];
