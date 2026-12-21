// Cas d'isolement des graphes d'un événement (mission 14o, ADR-409) : le personnel de B ne lit aucun total de
// l'événement de A (403 ou 404), et aucun identifiant ni nom de A n'apparaît dans la réponse.
import { withOwner } from '../../../support/db';
import { seedSales } from '../../backoffice/sales-seed';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.chartsSeeded) return;
  const sales = await withOwner((db) => seedSales(db, fx.w, { count: 12, rich: true }));
  fx.data.chartsSeeded = 'yes';
  fx.secrets.push(...sales.merchants, ...sales.pos);
}

const read = (operationId: string, chart: string): BackofficeIsolationCase => ({
  operationId,
  method: 'GET',
  path: (fx) => `/events/${fx.w.ids.eventA}/charts/${chart}`,
  prepare,
});

export const cases: BackofficeIsolationCase[] = [
  read('getEventActivityChart', 'activity'),
  read('getEventRankingsChart', 'rankings'),
  read('getEventTopupsChart', 'topups'),
  read('getEventFieldChart', 'field'),
];
