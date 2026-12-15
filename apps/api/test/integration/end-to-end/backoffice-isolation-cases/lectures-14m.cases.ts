// Cas d'isolement des lectures du commerçant et de l'organisateur (mission 14m, WP08 ; `listMerchantPayouts`,
// `listMerchantAdmins`, `getEventSuspenseBalance`) : le personnel de B ne lit ni les versements, ni les administrateurs
// d'un commerçant de A, ni le compte d'attente d'un événement de A (403 ou 404), et aucun identifiant de A n'apparaît.
// `getPlatformOverview` (aucun objet à viser) a sa preuve dédiée : `test/integration/platform-overview/`.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../../support/db';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepareMerchant(fx: BackofficeFixture): Promise<void> {
  if (fx.data.lectures14mMerchantId) return;
  const merchantId = randomUUID();
  await withOwner(async (db) => {
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, parent_id)
       VALUES ($1, 'MERCHANT', $2, 'Commerçant lectures 14m', $3)`,
      [merchantId, fx.w.ops.a, fx.w.ids.organizerA],
    );
  });
  fx.data.lectures14mMerchantId = merchantId;
  fx.secrets.push(merchantId);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listMerchantPayouts',
    method: 'GET',
    path: (fx) => `/merchants/${fx.data.lectures14mMerchantId}/payouts`,
    prepare: prepareMerchant,
  },
  {
    operationId: 'listMerchantAdmins',
    method: 'GET',
    path: (fx) => `/merchants/${fx.data.lectures14mMerchantId}/admins`,
    prepare: prepareMerchant,
  },
  {
    operationId: 'getEventSuspenseBalance',
    method: 'GET',
    path: (fx) => `/events/${fx.w.ids.eventA}/suspense-balance`,
  },
];
