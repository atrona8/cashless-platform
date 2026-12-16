// Cas d'isolement des opérations du relais de la mission AU (WP06, T027 ; interfaces.md §1 et §4, NFR-005) qui
// n'avaient aucun cas dans les balayages : le personnel du prestataire B ne lit ni la participation, ni le point de
// vente, ni les règles de redevance de la plateforme de A (`403` ou `404`), sans donnée de A dans la réponse.
// Les 22 autres opérations du §1 ont déjà leur cas (tableau dans la note du lot WP06).
import { withOwner } from '../../../support/db';
import { seedPos } from '../../vendors/vendor-fixtures';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

/** Participation et point de vente de A, reconnaissables : identifiants déposés comme secrets de A. */
async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.auParticipationId) return;
  const seeded = await withOwner((db) =>
    seedPos(db, {
      operatorId: fx.w.ops.a,
      eventId: fx.w.ids.eventA,
      name: `Commerçant-AU-${Date.now().toString(36)}`,
    }),
  );
  fx.data.auParticipationId = seeded.participationId;
  fx.data.auPosId = seeded.posId;
  fx.secrets.push(seeded.participationId, seeded.posId, seeded.merchantId);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'getParticipation',
    method: 'GET',
    path: (fx) => `/operators/${fx.w.ops.a}/participations/${fx.data.auParticipationId}`,
    prepare,
    note: 'Participation de A lue par B : même refus qu’une participation inconnue.',
  },
  {
    operationId: 'getPointOfSale',
    method: 'GET',
    path: (fx) => `/operators/${fx.w.ops.a}/points-of-sale/${fx.data.auPosId}`,
    prepare,
    note: 'Point de vente de A lu par B : même refus qu’un point de vente inconnu.',
  },
  {
    operationId: 'listPlatformFeeRules',
    method: 'GET',
    path: (fx) => `/operators/${fx.w.ops.a}/platform-fee-rules`,
    note: 'Règles de redevance de A lues par B : réservé à la plateforme, refusé à B.',
  },
];
