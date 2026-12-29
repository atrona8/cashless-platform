// Cas d'isolement de `listKycVerifications` (14k, WP04) : le personnel de B ne lit aucune identification de A
// (403 ou 404) ; aucun identifiant d'identification, de client ni les 4 derniers caractères d'une pièce de A
// n'apparaît dans une réponse faite à B.
import { randomUUID } from 'node:crypto';
import { freshPhone } from '../../../support/customer-auth';
import { withOwner } from '../../../support/db';
import { createTestCustomer } from '../../../support/fake-customer';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.kycA) return;
  const last4 = `S${randomUUID()
    .slice(0, 3)
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '1')}`;
  const { id, customerId } = await withOwner(async (db) => {
    const customer = await createTestCustomer(db, fx.w.ops.a);
    await db.query(
      'INSERT INTO customer_identity (customer_id, operator_id, phone) VALUES ($1, $2, $3)',
      [customer.customerId, fx.w.ops.a, freshPhone()],
    );
    await db.query(`SELECT set_config('app.operator_id', $1, false)`, [fx.w.ops.a]);
    const wallet = (
      await db.query<{ id: string }>(
        'INSERT INTO wallet (operator_id, ledger_id, customer_id) VALUES ($1, $2, $3) RETURNING id',
        [fx.w.ops.a, fx.w.ids.ledgerA, customer.customerId],
      )
    ).rows[0]!.id;
    // 0150 (SPEC §6.3) : un agent sans téléphone ne peut pas identifier.
    await db.query('UPDATE app_user SET phone = $2 WHERE id = $1', [
      fx.w.cashierA.userId,
      freshPhone(),
    ]);
    const { rows } = await db.query<{ id: string }>(
      `SELECT id FROM create_kyc_verification($1, NULL, 'NATIONAL_ID', 'SN', $2, '2031-05-31', $3)`,
      [wallet, last4, fx.w.cashierA.userId],
    );
    return { id: rows[0]!.id, customerId: customer.customerId };
  });
  fx.data.kycA = id;
  fx.secrets.push(id, customerId, last4);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listKycVerifications',
    method: 'GET',
    path: (fx) => `/kyc-verifications?event_id=${fx.w.ids.eventA}`,
    prepare,
  },
];
