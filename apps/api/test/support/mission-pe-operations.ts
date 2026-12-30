/**
 * Opérations de la mission PE (pertes « Autre ») : écartées de `media-isolation` (rien d'un
 * support), balayées par `backoffice-isolation` (cas `mission-pe.cases.ts`) et par
 * `x-roles-matrix`. Liste figée.
 */
export const MISSION_PE_OPERATIONS: readonly string[] = [
  'requestOtherPaymentGroupLoss',
  'requestOtherPaymentLossCancellation',
  'listOtherPaymentLosses',
];
