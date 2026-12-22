// Cas de la matrice x-roles : mission RS (WP19). Rôles lus dans le contrat, jamais recopiés ici. Le
// succès complet de chaque opération est prouvé par `other-payments/*`, `receipts/*` et
// `payouts/payout-schedule.spec.ts` ; ici, le droit seul (un rôle déclaré peut recevoir 404 ou 409).
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  { operationId: 'listOtherPaymentGaps' },
  { operationId: 'getOtherPaymentReceipt' },
  { operationId: 'requestOtherPaymentLoss' },
  { operationId: 'validatePayout' },
  { operationId: 'blockPayout' },
  { operationId: 'unblockPayout' },
  { operationId: 'validatePayoutResult' },
  { operationId: 'rejectPayoutResult' },
];
