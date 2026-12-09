// Cas d'isolement de la redevance (14i, WP04) : le personnel de B ne lit ni n'écrit la ligne de redevance de A
// (403 ou 404), ne lit pas le délai de contestation de A, et aucun identifiant, nom d'événement ni montant de A
// n'apparaît dans une réponse faite à B. NB : `confirmRoyaltyPayment` et `contestRoyaltyLine` exigent `Idempotency-Key`
// ; le balayage n'en envoie pas, donc l'OPERATOR_ADMIN de B y reçoit 400 (clé requise) avant le contrôleur — voir le
// rapport de WP04 (le 404 de ces deux écritures est prouvé par royalty.spec.ts, avec clé). La liste est celle de B (`selfScoped`) : ses lignes, aucune de A.
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';
import { closeEventWithRoyalty } from '../../royalty/royalty-fixtures';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.royaltyLineId) return;
  const { lineId, eventId, eventName } = await closeEventWithRoyalty(
    fx.w,
    fx.w.ops.a,
    fx.w.ids.organizerA,
    777_001,
    138_002,
  );
  fx.data.royaltyLineId = lineId!;
  fx.secrets.push(lineId!, eventId, eventName);
}

const line = (fx: BackofficeFixture) => `/royalty-lines/${fx.data.royaltyLineId}`;
const REASON = 'Motif de test suffisamment long';

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listRoyaltyLines',
    method: 'GET',
    path: () => '/royalty-lines',
    prepare,
    selfScoped: true,
    note: 'Liste du prestataire de la personne : 200 avec ses seules lignes (aucune de A).',
  },
  { operationId: 'getRoyaltyLine', method: 'GET', path: line, prepare },
  {
    operationId: 'validateRoyaltyLine',
    method: 'POST',
    path: (fx) => `${line(fx)}/validate`,
    body: () => ({}),
    prepare,
  },
  {
    operationId: 'blockRoyaltyLine',
    method: 'POST',
    path: (fx) => `${line(fx)}/block`,
    body: () => ({ reason: REASON }),
    prepare,
  },
  {
    operationId: 'unblockRoyaltyLine',
    method: 'POST',
    path: (fx) => `${line(fx)}/unblock`,
    prepare,
  },
  {
    operationId: 'confirmRoyaltyPayment',
    method: 'POST',
    path: (fx) => `${line(fx)}/confirm-payment`,
    body: () => ({ paid_on: '2026-12-05', reference: 'VIR-ISOLATION' }),
    prepare,
  },
  {
    operationId: 'contestRoyaltyLine',
    method: 'POST',
    path: (fx) => `${line(fx)}/contest`,
    body: () => ({ reason: REASON }),
    prepare,
  },
  {
    operationId: 'getRoyaltyContestDelay',
    method: 'GET',
    path: (fx) => `/operators/${fx.w.ops.a}/royalty-contest-delay`,
    prepare,
  },
  {
    operationId: 'setRoyaltyContestDelay',
    method: 'PUT',
    path: (fx) => `/operators/${fx.w.ops.a}/royalty-contest-delay`,
    body: () => ({ days: 30 }),
    prepare,
  },
];
