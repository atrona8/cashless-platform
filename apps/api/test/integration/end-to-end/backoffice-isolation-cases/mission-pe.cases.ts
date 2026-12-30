// Cas d'isolement de la mission PE (ADR-477) : le personnel de B n'atteint ni les pertes « Autre »
// de A, ni leur demande groupée, ni leur annulation. La perte de A est écrite en propriétaire,
// gardes suspendues : le refus vient de l'isolement, pas d'un identifiant inconnu.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../../support/db';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.lossA) return;
  const [purchase, loss, session] = [randomUUID(), randomUUID(), randomUUID()];
  const { ops, ids, operatorAdminA, organizerAdminA } = fx.w;
  await withOwner(async (db) => {
    await db.query('SET session_replication_role = replica');
    await db.query(
      `INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key,
                                        request_hash, occurred_at, source, created_by,
                                        approved_by, metadata)
       VALUES ($1, $2, $3, $4, 'ADJUSTMENT', $5, 'empreinte de test', now(), 'BACKOFFICE', $6, $7,
               '{"reason": "MOTIF-SECRET-PE"}')`,
      [
        loss,
        ops.a,
        ids.ledgerA,
        ids.eventA,
        `isolation-pe:${loss}`,
        operatorAdminA.userId,
        organizerAdminA.userId,
      ],
    );
    await db.query(
      `INSERT INTO other_payment (id, operator_id, ledger_id, tx_id, cash_session_id, other_method,
                                  amount, proof_kind, reference_suffix, created_by, loss_tx_id)
       VALUES ($1, $2, $3, gen_random_uuid(), $4, 'WAVE', 4343, 'REFERENCE_SUFFIX', '8Y8Y', $5,
               $6)`,
      [purchase, ops.a, ids.ledgerA, session, operatorAdminA.userId, loss],
    );
    await db.query('SET session_replication_role = DEFAULT');
  });
  fx.data.lossA = loss;
  fx.data.lossSessionA = session;
  fx.secrets.push(purchase, loss, session, 'MOTIF-SECRET-PE', '8Y8Y');
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'requestOtherPaymentGroupLoss',
    method: 'POST',
    path: (fx) => `/ledgers/${fx.w.ids.ledgerA}/other-payment-losses/approval-requests`,
    body: (fx) => ({
      cash_session_id: fx.data.lossSessionA,
      other_method: 'WAVE',
      reason: 'Essai d’un autre prestataire.',
    }),
    prepare,
  },
  {
    operationId: 'requestOtherPaymentLossCancellation',
    method: 'POST',
    path: (fx) =>
      `/ledgers/${fx.w.ids.ledgerA}/other-payment-losses/${fx.data.lossA}` +
      '/cancellation/approval-requests',
    body: () => ({ reason: 'Essai d’un autre prestataire.' }),
    prepare,
  },
  {
    operationId: 'listOtherPaymentLosses',
    method: 'GET',
    path: (fx) => `/ledgers/${fx.w.ids.ledgerA}/other-payment-losses`,
    prepare,
  },
];
