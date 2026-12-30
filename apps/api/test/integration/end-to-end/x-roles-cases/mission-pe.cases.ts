// Cas de la matrice x-roles : mission PE (ADR-477). Rôles lus dans le contrat ; le succès complet
// est prouvé par `other-payments/*` ; ici, le droit seul.
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  { operationId: 'requestOtherPaymentGroupLoss' },
  { operationId: 'requestOtherPaymentLossCancellation' },
  { operationId: 'listOtherPaymentLosses' },
];
