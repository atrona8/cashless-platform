// Cas d'isolement des opérations du personnel des demandes d'annulation hors délai (14m, WP03) : le personnel de B (dont
// un superviseur) ne lit ni ne décide la demande de A ; aucune valeur de A n'apparaît dans la réponse. Un cas par
// opération. `listEventSaleReversalRequests` : événement de A inconnu de B, 404.
import { withOwner } from '../../../support/db';
import { seedPendingRequest } from '../../sale-reversal-requests/seed-request';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.saleReversalRequestId) return;
  const seeded = await withOwner((db) =>
    seedPendingRequest(db, {
      operatorId: fx.w.ops.a,
      eventId: fx.w.ids.eventA,
      ledgerId: fx.w.ids.ledgerA,
      actorId: fx.w.operatorAdminA.userId,
    }),
  );
  fx.data.saleReversalRequestId = seeded.requestId;
  fx.secrets.push(seeded.requestId, seeded.transactionId, seeded.deviceId, seeded.serial);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listEventSaleReversalRequests',
    method: 'GET',
    path: (fx) => `/events/${fx.w.ids.eventA}/sale-reversal-requests`,
    prepare,
  },
  {
    operationId: 'validateSaleReversalRequest',
    method: 'POST',
    path: (fx) => `/sale-reversal-requests/${fx.data.saleReversalRequestId}/validate`,
    body: () => ({}),
    prepare,
  },
  {
    operationId: 'refuseSaleReversalRequest',
    method: 'POST',
    path: (fx) => `/sale-reversal-requests/${fx.data.saleReversalRequestId}/refuse`,
    body: () => ({ refusal_reason: 'Motif de refus de test' }),
    prepare,
  },
];
