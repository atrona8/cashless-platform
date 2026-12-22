// Cas d'isolement des jours fermés (14i, WP05 ; mission RS, WP19). Depuis la mission RS (ADR-413, ADR-411), un
// `OPERATOR_ADMIN` lit les jours du pays et les SIENS, et n'écrit que les siens : lecture et ajout ne désignent aucun
// objet de A (`selfScoped`) ; le balayage vérifie que le jour fermé de A, nommé d'une valeur secrète, n'y figure pas.
// `removeClosedDay` vise ce jour de A : refus, comme pour tout autre membre du personnel de B.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../../support/db';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.closedDayId) return;
  const label = `FERMETURE-SECRET-${randomUUID()}`;
  fx.data.closedDayId = await withOwner(async (db) => {
    const id = randomUUID();
    await db.query(
      `INSERT INTO closed_day (id, country_code, kind, weekday, label, created_by, operator_id)
       VALUES ($1, 'SN', 'WEEKLY', 3, $2, $3, $4)`,
      [id, label, randomUUID(), fx.w.ops.a],
    );
    return id;
  });
  fx.secrets.push(fx.data.closedDayId, label);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listClosedDays',
    method: 'GET',
    path: () => '/platform/closed-days?country_code=SN',
    prepare,
    selfScoped: true,
  },
  {
    operationId: 'addClosedDay',
    method: 'POST',
    path: () => '/platform/closed-days',
    body: () => ({ country_code: 'SN', kind: 'WEEKLY', weekday: 2, label: 'Jour de test' }),
    selfScoped: true,
    note: 'OPERATOR_ADMIN de B ajoute un jour à son seul calendrier (201), jamais à celui de A ni du pays.',
  },
  {
    operationId: 'removeClosedDay',
    method: 'DELETE',
    path: (fx) => `/platform/closed-days/${fx.data.closedDayId}`,
    prepare,
  },
];
