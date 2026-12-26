// Cas d'isolement du virement PSP (mission MU, WP10) : le personnel de B ne lit ni ne demande
// aucun virement sur le grand livre de A ; ni l'identifiant d'une demande de A ni sa référence
// bancaire n'apparaissent dans une réponse faite à B.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../../support/db';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.pspSettlementA) return;
  const reference = `VIR-SECRET-${randomUUID().slice(0, 8)}`;
  const id = await withOwner(async (db) => {
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO approval_request (operator_id, action, target_id, payload, requested_by)
       VALUES ($1, 'PSP_SETTLEMENT', $2, $3::jsonb, $4) RETURNING id`,
      [
        fx.w.ops.a,
        fx.w.ids.ledgerA,
        JSON.stringify({
          ledger_id: fx.w.ids.ledgerA,
          channel: 'WAVE',
          amount: 4_343,
          bank_reference: reference,
        }),
        fx.w.platformAdmin.userId,
      ],
    );
    return rows[0]!.id;
  });
  fx.data.pspSettlementA = id;
  fx.secrets.push(id, reference);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listPspSettlements',
    method: 'GET',
    path: (fx) => `/ledgers/${fx.w.ids.ledgerA}/psp-settlements`,
    prepare,
  },
  {
    operationId: 'requestPspSettlement',
    method: 'POST',
    path: (fx) => `/ledgers/${fx.w.ids.ledgerA}/psp-settlements/approval-requests`,
    body: () => ({ channel: 'WAVE', amount: 100, bank_reference: `VIR-${randomUUID()}` }),
    prepare,
  },
];
