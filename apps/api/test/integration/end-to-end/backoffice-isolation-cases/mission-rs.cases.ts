// Cas d'isolement de la mission RS (WP19) : le personnel de B n'atteint ni les achats « Autre » de A (écarts,
// photo du reçu, perte ; ADR-351, ADR-352) ni ses versements (actes de la plateforme seule, ADR-413). Objets
// écrits en propriétaire, gardes suspendues, photo comprise : les achats sont refusés par l'isolement, pas pour un
// identifiant inconnu. Les versements le sont d'abord par le RÔLE (personne du prestataire n'y écrit) ; leur isolement
// est prouvé par `payouts/payout-schedule.spec.ts` (autre prestataire : 404).
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../../support/db';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.otherPaymentA) return;
  const [purchase, payout, reason] = [randomUUID(), randomUUID(), `BLOCAGE-SECRET-${randomUUID()}`];
  const { ops, ids, operatorAdminA } = fx.w;
  await withOwner(async (db) => {
    await db.query('SET session_replication_role = replica');
    await db.query(
      `INSERT INTO other_payment (id, operator_id, ledger_id, tx_id, cash_session_id, other_method,
                                  amount, proof_kind, reference_suffix, created_by)
       VALUES ($1, $2, $3, gen_random_uuid(), gen_random_uuid(), 'WAVE', 4242, 'REFERENCE_SUFFIX',
               '9Z9Z', $4)`,
      [purchase, ops.a, ids.ledgerA, operatorAdminA.userId],
    );
    await db.query(
      `INSERT INTO receipt_photo (other_payment_id, operator_id, object_key, cipher_sha256, kid,
                                  media_type, size_bytes, sha256)
       VALUES ($1, $2, $3, repeat('a', 64), 'k1', 'image/png', 10, repeat('b', 64))`,
      [purchase, ops.a, `PHOTO-SECRET-${purchase}`],
    );
    await db.query(
      `INSERT INTO payout (id, operator_id, ledger_id, beneficiary_id, amount, method, status,
                           initiated_by, due_date, prepared_at, prepared_by_system, blocked_reason,
                           blocked_by)
       VALUES ($1, $2, $3, $2, 4242, 'BANK_TRANSFER', 'BLOCKED', $4, current_date, now(), true, $5, $4)`,
      [payout, ops.a, ids.ledgerA, operatorAdminA.userId, reason],
    );
    await db.query('SET session_replication_role = DEFAULT');
  });
  fx.data.otherPaymentA = purchase;
  fx.data.payoutA = payout;
  // `9Z9Z` : la preuve ne sort pas non plus.
  fx.secrets.push(purchase, reason, '9Z9Z');
}

const payoutPost = (
  operationId: string,
  suffix: string,
  body: Record<string, unknown> = {},
): BackofficeIsolationCase => ({
  operationId,
  method: 'POST',
  path: (fx) => `/payouts/${fx.data.payoutA}/${suffix}`,
  body: () => body,
  prepare,
});

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listOtherPaymentGaps',
    method: 'GET',
    path: (fx) => `/ledgers/${fx.w.ids.ledgerA}/other-payments/gaps`,
    prepare,
  },
  {
    operationId: 'getOtherPaymentReceipt',
    method: 'GET',
    path: (fx) => `/other-payments/${fx.data.otherPaymentA}/receipt`,
    prepare,
  },
  {
    operationId: 'requestOtherPaymentLoss',
    method: 'POST',
    path: (fx) =>
      `/ledgers/${fx.w.ids.ledgerA}/other-payments/${fx.data.otherPaymentA}/loss/approval-requests`,
    body: () => ({ amount: 4242, reason: 'Essai d’un autre prestataire.' }),
    prepare,
  },
  payoutPost('validatePayout', 'validation'),
  payoutPost('blockPayout', 'block', { reason: 'Essai' }),
  payoutPost('unblockPayout', 'unblock'),
  payoutPost('validatePayoutResult', 'result-validation', { result_entry_no: 1 }),
  payoutPost('rejectPayoutResult', 'result/reject', { result_entry_no: 1, reason: 'Essai' }),
];
