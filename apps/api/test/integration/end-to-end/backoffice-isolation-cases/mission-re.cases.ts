// Cas d'isolement de la liste des corrections de recharges en espèces (mission RE, lot WP07) : le personnel de B
// ne lit rien de l'événement de A (403 ou 404). Les données réelles sont opposées à B dans
// `topups/corrections-list.spec.ts`.
import type { BackofficeIsolationCase } from './registry';

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listCashTopupCorrections',
    method: 'GET',
    path: (fx) => `/events/${fx.w.ids.eventA}/cash-topup-corrections`,
  },
];
