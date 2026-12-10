// Cas d'isolement de `listBlockedAppWallets` (14m, WP04 ; OPE-14, ADR-334) : le personnel de B qui vise le prestataire
// de A ne lit rien (403 ou 404, aucune donnée). Le contenu de la liste (portefeuilles de A absents d'une réponse faite à
// B) est prouvé par `chargebacks/blocked-wallets.spec.ts`, qui amorce de vraies contestations.
import type { BackofficeIsolationCase } from './registry';

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listBlockedAppWallets',
    method: 'GET',
    path: (fx) => `/operators/${fx.w.ops.a}/blocked-wallets`,
  },
];
