// Festivalier financé des tests. Déplacé depuis `integration/refunds/create-fixtures.ts` (mission B, WP04).
import { freshPhone } from './customer-auth';
import { withOwner } from './db';
import { createCustomerWallet, createTestCustomer, type TestCustomer } from './fake-customer';
import type { MediaWorld } from './media-fixtures';

export interface FundedCustomer {
  customer: TestCustomer;
  phone: string;
  walletId: string;
}

/** Festivalier du prestataire A, numéro vérifié, portefeuille crédité de `funds` (solde payé). */
export async function fundedCustomer(
  w: MediaWorld,
  funds = 10_000,
  operatorId: string = w.ops.a,
  ledgerId: string = w.ids.ledgerA,
): Promise<FundedCustomer> {
  return withOwner(async (db) => {
    const customer = await createTestCustomer(db, operatorId);
    const phone = freshPhone();
    await db.query(
      'INSERT INTO customer_identity (customer_id, operator_id, phone) VALUES ($1, $2, $3)',
      [customer.customerId, operatorId, phone],
    );
    const { walletId } = await createCustomerWallet(db, {
      operatorId,
      ledgerId,
      customerId: customer.customerId,
      funds,
    });
    return { customer, phone, walletId };
  });
}
