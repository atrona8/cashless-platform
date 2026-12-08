// Cas d'isolement des jours fermés (14i, WP05) : calendrier de la plateforme, `PLATFORM_ADMIN` seul. Tout le
// personnel de B reçoit un refus (403) ; rien n'est lu ni écrit. Le jour fermé de `removeClosedDay` est déposé en
// base par `prepare`, pour que le refus vienne du rôle et non d'un identifiant inconnu.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../../support/db';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.closedDayId) return;
  fx.data.closedDayId = await withOwner(async (db) => {
    const id = randomUUID();
    await db.query(
      `INSERT INTO closed_day (id, country_code, kind, weekday, label, created_by)
       VALUES ($1, 'ZZ', 'WEEKLY', 3, 'Jour fermé de test', $2)`,
      [id, randomUUID()],
    );
    return id;
  });
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listClosedDays',
    method: 'GET',
    path: () => '/platform/closed-days?country_code=SN',
  },
  {
    operationId: 'addClosedDay',
    method: 'POST',
    path: () => '/platform/closed-days',
    body: () => ({ country_code: 'SN', kind: 'WEEKLY', weekday: 2, label: 'Jour de test' }),
  },
  {
    operationId: 'removeClosedDay',
    method: 'DELETE',
    path: (fx) => `/platform/closed-days/${fx.data.closedDayId}`,
    prepare,
  },
];
