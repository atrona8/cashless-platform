// Liste FIGÉE des deux opérations du virement PSP ajoutées par la mission MU (WP10 ; ADR-429),
// balayées par `integration/end-to-end/backoffice-isolation.spec.ts` (cas
// `backoffice-isolation-cases/mission-mu.cases.ts`) et la matrice `x-roles` ; écartées du balayage
// des bracelets (`media-isolation`), dont le champ `x-process` les attrape.
export const MISSION_MU_OPERATIONS: readonly string[] = [
  'requestPspSettlement',
  'listPspSettlements',
];
