// Monde des virements PSP (mission MU, WP10) : l'événement A du monde des bracelets, en service,
// avec un compte A-PSP-WAVE alimenté par un achat d'UV, et deux personnes de la plateforme.
// Écritures directes en base : amorçage et lectures seulement.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { addPspAccount, fundWallet, openConformingLedger } from '../../support/conforming-ledger';
import { createCustomerWallet, createTestCustomer } from '../../support/fake-customer';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { seedPaymentConfiguration } from '../payments/payments-fixtures';
import { createMediaWorld, goLive, ownerRows, type MediaWorld } from '../../support/media-fixtures';

export interface SettlementWorld {
  w: MediaWorld;
  app: INestApplication;
  ledger: string;
  admin1: TestPerson;
  admin2: TestPerson;
}

export async function createSettlementWorld(): Promise<SettlementWorld> {
  const w = await createMediaWorld();
  const admin2 = await withOwner(async (db) => {
    // Le moteur lit la configuration figée : l'événement doit porter son contrat.
    await seedPaymentConfiguration(db, w);
    await goLive(db, w.ops.a, w.ids.eventA, w.operatorAdminA.userId);
    await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
    await addPspAccount(db, w.ids.ledgerA, 'WAVE');
    return w.idp.createPerson(db, {
      operatorId: null,
      roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }],
    });
  });
  const app = await createTestApp({ identity: w.idp });
  return { w, app, ledger: w.ids.ledgerA, admin1: w.platformAdmin, admin2 };
}

/** Grand livre d'un second événement du même prestataire, avec son compte A-PSP-WAVE. */
export async function secondLedger(s: SettlementWorld): Promise<string> {
  return withOwner(async (db) => {
    await db.query(`SELECT set_config('app.operator_id', $1, false)`, [s.w.ops.a]);
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO event (operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                          funds_holder)
       SELECT operator_id, organizer_id, 'Second événement', currency, timezone, jurisdiction_id,
              funds_holder
         FROM event WHERE id = $1 RETURNING id`,
      [s.w.ids.eventA],
    );
    const { ledgerId } = await openConformingLedger(db, rows[0]!.id);
    await addPspAccount(db, ledgerId, 'WAVE');
    return ledgerId;
  });
}

/** Argent encaissé par le PSP : achat d'UV d'un portefeuille, débité sur A-PSP-WAVE. */
export async function fundPsp(s: SettlementWorld, amount: number): Promise<void> {
  await withOwner(async (db) => {
    await db.query(`SELECT set_config('app.operator_id', $1, false)`, [s.w.ops.a]);
    const { customerId } = await createTestCustomer(db, s.w.ops.a);
    const { walletId } = await createCustomerWallet(db, {
      operatorId: s.w.ops.a,
      ledgerId: s.ledger,
      customerId,
    });
    const { rows } = await db.query<{ id: string }>(
      `SELECT id FROM account WHERE wallet_id = $1 AND purpose = 'WALLET_PAID'`,
      [walletId],
    );
    await fundWallet(db, s.ledger, rows[0]!.id, amount, { moneyAccountCode: 'A-PSP-WAVE' });
  });
}

/** Solde d'un compte du grand livre (débit positif). */
export async function balance(s: SettlementWorld, code: string): Promise<number> {
  const rows = await ownerRows<{ b: string }>(
    `SELECT coalesce(sum(p.amount), 0)::text AS b FROM posting p
       JOIN account a ON a.id = p.account_id WHERE a.ledger_id = $1 AND a.code = $2`,
    [s.ledger, code],
  );
  return Number(rows[0]!.b);
}

export async function settlementCount(s: SettlementWorld): Promise<number> {
  const rows = await ownerRows<{ n: number }>(
    `SELECT count(*)::int AS n FROM journal_transaction
      WHERE ledger_id = $1 AND type = 'PSP_SETTLEMENT'`,
    [s.ledger],
  );
  return rows[0]!.n;
}

export const bearer = (who: TestPerson) => ({ Authorization: `Bearer ${who.token}` });

export const server = (s: SettlementWorld) => request(s.app.getHttpServer());

export const requestSettlement = (
  s: SettlementWorld,
  who: TestPerson,
  body: unknown,
  ledger = s.ledger,
  key: string = randomUUID(),
) =>
  server(s)
    .post(`/v1/ledgers/${ledger}/psp-settlements/approval-requests`)
    .set(bearer(who))
    .set('Idempotency-Key', key)
    .send(body as object);

export const decide = (
  s: SettlementWorld,
  who: TestPerson,
  id: string,
  decision: 'approve' | 'reject' = 'approve',
  key: string = randomUUID(),
) =>
  server(s)
    .post(`/v1/approval-requests/${id}/${decision}`)
    .set(bearer(who))
    .set('Idempotency-Key', key)
    .send(decision === 'reject' ? { note: 'Référence erronée' } : {});

export const readRequest = (s: SettlementWorld, who: TestPerson, id: string) =>
  server(s).get(`/v1/approval-requests/${id}`).set(bearer(who));

export const listSettlements = (
  s: SettlementWorld,
  who: TestPerson,
  query = '',
  ledger = s.ledger,
) => server(s).get(`/v1/ledgers/${ledger}/psp-settlements${query}`).set(bearer(who));

export const order = (amount: number, reference: string = `VIR-${randomUUID()}`) => ({
  channel: 'WAVE',
  amount,
  bank_reference: reference,
});

/** Demande créée par le premier administrateur ; rend son identifiant. */
export async function pending(
  s: SettlementWorld,
  amount: number,
  reference?: string,
): Promise<string> {
  const res = await requestSettlement(s, s.admin1, order(amount, reference));
  if (res.status !== 202) throw new Error(`demande : ${res.status} ${res.text}`);
  return String(res.body.approval_request_id);
}
