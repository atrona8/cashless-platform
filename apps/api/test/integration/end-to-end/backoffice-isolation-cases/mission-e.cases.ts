// Cas d'isolement des routes de personne de la mission E (WP14, T068 ; interfaces.md §1, §2) : le personnel du
// prestataire B (OPERATOR_ADMIN, ORGANIZER_ADMIN, SUPERVISOR, CASHIER) n'atteint ni la fiche, ni la désactivation, ni la
// réactivation d'une personne de A, ni le déblocage d'un caissier ou d'un vendeur de A : `403` ou `404` sans oracle,
// aucune donnée de A dans la réponse, rien de modifié chez A.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../../support/db';
import { testPinDigester } from '../../../support/app';
import { seedPos, seedVendor } from '../../vendors/vendor-fixtures';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

/** Vendeur bloqué de A (nom et commerçant reconnaissables) : cible de `unlockVendor`. */
async function prepareVendor(fx: BackofficeFixture): Promise<void> {
  if (fx.data.lockedVendorId) return;
  const pinHash = await testPinDigester().hash('135790');
  const name = `Commerçant-E-${randomUUID().slice(0, 8)}`;
  const display = `Vendeur-E-${randomUUID().slice(0, 8)}`;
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
  fx.data.lockedVendorId = vendorId;
  fx.secrets.push(vendorId, name, display);
}

/** Les personnes de A existent déjà dans le monde (`fx.w`) : leurs identifiants sont des secrets de A. */
const userOfA = (fx: BackofficeFixture): string => fx.w.cashierA.userId;

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'getUser',
    method: 'GET',
    path: (fx) => `/operators/${fx.w.ops.a}/users/${userOfA(fx)}`,
    note: 'Fiche d’une personne de A lue par B : le prestataire de la route n’est pas celui de B ; même refus qu’une personne inconnue.',
  },
  {
    operationId: 'disableUser',
    method: 'POST',
    path: (fx) => `/operators/${fx.w.ops.a}/users/${userOfA(fx)}/disable`,
    body: () => ({}),
  },
  {
    operationId: 'enableUser',
    method: 'POST',
    path: (fx) => `/operators/${fx.w.ops.a}/users/${userOfA(fx)}/enable`,
    body: () => ({}),
  },
  {
    operationId: 'unlockCashier',
    method: 'POST',
    path: (fx) => `/cashiers/${userOfA(fx)}/unlock`,
    body: () => ({}),
  },
  {
    operationId: 'unlockVendor',
    method: 'POST',
    path: (fx) => `/vendors/${fx.data.lockedVendorId}/unlock`,
    body: () => ({}),
    prepare: prepareVendor,
  },
];
