/**
 * Opérations ajoutées par la mission AL, toutes servies : balayées par `backoffice-isolation.spec.ts`
 * (cas `backoffice-isolation-cases/mission-al.cases.ts`) et la matrice `x-roles` ; écartées du
 * balayage des bracelets (`media-isolation`), que leur champ `x-process` attraperait.
 */
export const MISSION_AL_SERVED_OPERATIONS: readonly string[] = [
  'requestAnomalyResolution',
  'getPlatformSmsPolicy',
  'setPlatformSmsPolicy',
  'getMerchantArticleStatement',
];
