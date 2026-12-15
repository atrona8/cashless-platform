// Cas d'isolement de `listMerchantEvents` (mission 14h, WP02) : le personnel de B ne lit pas les événements d'un
// commerçant de A (403 ou 404), et aucun identifiant de A (commerçant, événement, participation) n'apparaît.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../../support/db';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.merchantEventsMerchantId) return;
  const merchantId = randomUUID();
  const participationId = randomUUID();
  await withOwner(async (db) => {
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, parent_id)
       VALUES ($1, 'MERCHANT', $2, 'Commerçant événements', $3)`,
      [merchantId, fx.w.ops.a, fx.w.ids.organizerA],
    );
    await db.query(
      `INSERT INTO merchant_participation (id, operator_id, event_id, merchant_id, link_type, payout_to)
       VALUES ($1, $2, $3, $4, 'INTERNAL', $5)`,
      [participationId, fx.w.ops.a, fx.w.ids.eventA, merchantId, fx.w.ids.organizerA],
    );
  });
  fx.data.merchantEventsMerchantId = merchantId;
  fx.secrets.push(merchantId, participationId);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listMerchantEvents',
    method: 'GET',
    path: (fx) => `/merchants/${fx.data.merchantEventsMerchantId}/events`,
    prepare,
  },
];
