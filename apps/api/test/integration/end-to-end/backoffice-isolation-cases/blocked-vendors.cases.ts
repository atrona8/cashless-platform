// Cas d'isolement de `listEventBlockedVendors` (14h, WP03) : le personnel de B ne lit pas les vendeurs bloqués de
// l'événement de A (403 ou 404), et aucun identifiant de vendeur ni nom de commerçant de A n'apparaît.
import { withOwner } from '../../../support/db';
import { testPinDigester } from '../../../support/app';
import { seedPos, seedVendor } from '../../vendors/vendor-fixtures';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.blockedVendorId) return;
  const pinHash = await testPinDigester().hash('135790');
  const name = `Commerçant-secret-${Date.now().toString(36)}`;
  const display = `Vendeur-secret-${Date.now().toString(36)}`;
  const vendorId = await withOwner(async (db) => {
    const { merchantId } = await seedPos(db, {
      operatorId: fx.w.ops.a,
      eventId: fx.w.ids.eventA,
      name,
    });
    const id = await seedVendor(db, {
      operatorId: fx.w.ops.a,
      merchantId,
      actorId: fx.w.operatorAdminA.userId,
      displayName: display,
      pinHash,
    });
    await db.query(
      'UPDATE vendor SET locked_at = clock_timestamp(), failed_attempts = 5 WHERE id = $1',
      [id],
    );
    return id;
  });
  fx.data.blockedVendorId = vendorId;
  fx.secrets.push(vendorId, name, display);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listEventBlockedVendors',
    method: 'GET',
    path: (fx) => `/events/${fx.w.ids.eventA}/blocked-vendors`,
    prepare,
  },
];
