// Cas d'isolement de `listCashDeposits` (14k, WP04) : le personnel de B ne lit aucun dépôt du grand livre de A
// (403 ou 404) ; ni l'identifiant d'une demande de A ni sa référence bancaire n'apparaissent dans une réponse faite à B.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../../support/db';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.cashDepositA) return;
  const reference = `BORD-SECRET-${randomUUID().slice(0, 8)}`;
  const id = await withOwner(async (db) => {
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO approval_request (operator_id, action, target_id, payload, requested_by)
       VALUES ($1, 'CASH_DEPOSIT', $2, $3::jsonb, $4) RETURNING id`,
      [
        fx.w.ops.a,
        fx.w.ids.ledgerA,
        JSON.stringify({ ledger_id: fx.w.ids.ledgerA, amount: 4_242, bank_reference: reference }),
        fx.w.operatorAdminA.userId,
      ],
    );
    return rows[0]!.id;
  });
  fx.data.cashDepositA = id;
  fx.secrets.push(id, reference);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listCashDeposits',
    method: 'GET',
    path: (fx) => `/ledgers/${fx.w.ids.ledgerA}/cash-deposits`,
    prepare,
  },
];
