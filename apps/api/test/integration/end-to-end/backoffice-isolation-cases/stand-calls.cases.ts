// Cas d'isolement des opérations du personnel des appels des stands (14i, WP03) : le personnel de B (dont un
// superviseur) ne lit ni ne modifie l'appel de A ; aucune valeur de A n'apparaît dans la réponse. Un cas par
// opération (lecture et écriture hors périmètre). `listEventStandCalls` : événement de A inconnu de B, 404.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../../support/db';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.standCallId) return;
  const deviceId = randomUUID();
  const callId = randomUUID();
  const serial = `ISO-CALL-${deviceId.slice(0, 8)}`;
  await withOwner(async (db) => {
    const part = randomUUID();
    const pos = randomUUID();
    const merchant = randomUUID();
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code, parent_id)
       VALUES ($1, 'MERCHANT', $2, 'Commerçant isolement appels', 'SN', $3)`,
      [merchant, fx.w.ops.a, fx.w.ids.organizerA],
    );
    await db.query(
      `INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to)
       VALUES ($1, $2, $3, $4, 'EXTERNAL', $4)`,
      [part, fx.w.ops.a, fx.w.ids.eventA, merchant],
    );
    await db.query(
      `INSERT INTO point_of_sale (id, operator_id, participation_id, name) VALUES ($1, $2, $3, $4)`,
      [pos, fx.w.ops.a, part, `Stand ${pos.slice(0, 8)}`],
    );
    await db.query(
      `INSERT INTO device (id, operator_id, kind, app_mode, event_id, pos_id, serial, status)
       VALUES ($1, $2, 'POS', 'CATALOG_POS', $3, $4, $5, 'ACTIVE')`,
      [deviceId, fx.w.ops.a, fx.w.ids.eventA, pos, serial],
    );
    await db.query(
      `INSERT INTO stand_call (id, operator_id, event_id, device_id, pos_id, reason)
       VALUES ($1, $2, $3, $4, $5, 'CASH')`,
      [callId, fx.w.ops.a, fx.w.ids.eventA, deviceId, pos],
    );
  });
  fx.data.standCallId = callId;
  fx.secrets.push(callId, deviceId, serial);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listEventStandCalls',
    method: 'GET',
    path: (fx) => `/events/${fx.w.ids.eventA}/stand-calls`,
    prepare,
  },
  {
    operationId: 'getStandCall',
    method: 'GET',
    path: (fx) => `/stand-calls/${fx.data.standCallId}`,
    prepare,
  },
  {
    operationId: 'takeStandCall',
    method: 'POST',
    path: (fx) => `/stand-calls/${fx.data.standCallId}/take`,
    body: () => ({}),
    prepare,
  },
  {
    operationId: 'closeStandCall',
    method: 'POST',
    path: (fx) => `/stand-calls/${fx.data.standCallId}/close`,
    body: () => ({ outcome: 'NO_ACTION' }),
    prepare,
  },
];
