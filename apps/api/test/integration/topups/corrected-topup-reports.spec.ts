// Calculs et relevés après correction d'une recharge en espèces (mission RE, WP05 ; FR-012, FR-016 ;
// SPEC §5.6, §11.2, §12.3, ADR-475). Un seul jeu, écrit par l'API et par les fonctions de la base ;
// chaque lecteur de recharges doit rendre le même net : 9 000 (100 000 corrigés deux fois) + 0
// (5 000 annulés) + 7 000 (intacte) = 16 000.
import request from 'supertest';
import { readBases } from '../../../src/closing/calculators/operator-fee';
import type { ClosingContext } from '../../../src/closing/calculators/calculator';
import { TenantTx } from '../../../src/db/tenant-tx';
import { createCashWorld, type CashWorld } from '../../support/cash-fixtures';
import { correctCashTopup, type CashCorrection } from '../../support/cash-correction';
import { withOwner } from '../../support/db';
import { createTestCustomer, type TestCustomer } from '../../support/fake-customer';
import { ledgerIsSound, ownerRows as rows, type SeededMedia } from '../../support/media-fixtures';

const NET = 16_000;

describe('une recharge annulée ne compte plus comme une recharge', () => {
  let c: CashWorld;
  let customer: TestCustomer;
  let fixedMedia: SeededMedia;
  let fixedWallet: string;
  let wrongId: string;
  let first: CashCorrection;
  let second: CashCorrection;
  let cancelled: CashCorrection;

  const recharge = async (amount: number) => {
    const m = await c.fresh(c.batches.plain);
    const { walletId, status } = await c.activate(m);
    expect(status).toBe(201);
    const res = await c.topup(c.topupBody(m, amount));
    expect(res.status).toBe(201);
    return { m, walletId, txId: String(res.body.transaction_id) };
  };
  const correct = (m: SeededMedia, wrongTxId: string, correctedAmount: number | null) =>
    correctCashTopup(c.app, {
      operatorId: c.w.ops.a,
      deviceId: c.device.deviceId,
      sessionId: c.session.sessionId,
      mediaId: m.id,
      cashierId: c.w.cashierA.userId,
      supervisorId: c.w.supervisorA.userId,
      wrongTxId,
      correctedAmount,
    });
  const get = (path: string) =>
    request(c.app.getHttpServer())
      .get(path)
      .set('Authorization', `Bearer ${c.w.operatorAdminA.token}`);
  const chart = async (name: string) => {
    const res = await request(c.app.getHttpServer())
      .get(`/v1/events/${c.w.ids.eventA}/charts/${name}`)
      .set('Authorization', `Bearer ${c.w.organizerAdminA.token}`);
    expect(res.status).toBe(200);
    return res.body;
  };
  const dashboard = async () => {
    const res = await get(`/v1/operators/${c.w.ops.a}/dashboard`);
    expect(res.status).toBe(200);
    const event = res.body.live_events.find(
      (e: { event_id: string }) => e.event_id === c.w.ids.eventA,
    );
    return { today: event.topups_today, total: res.body.topups_today };
  };
  const feeBase = () =>
    c.app
      .get(TenantTx)
      .run(c.w.ops.a, async (client) =>
        Number(
          (await readBases({ client, ledgerId: c.w.ids.ledgerA } as unknown as ClosingContext))
            .TOPUP_AMOUNT,
        ),
      );

  beforeAll(async () => {
    c = await createCashWorld({ eventStaff: true });
    const fixed = await recharge(100_000);
    fixedMedia = fixed.m;
    fixedWallet = fixed.walletId;
    wrongId = fixed.txId;
    first = await correct(fixedMedia, wrongId, 10_000);
    second = await correct(fixedMedia, first.correctedTxId!, 9_000);
    const gone = await recharge(5_000);
    cancelled = await correct(gone.m, gone.txId, null);
    await recharge(7_000);
    customer = await withOwner(async (db) => {
      const created = await createTestCustomer(db, c.w.ops.a);
      await db.query('BEGIN');
      await db.query('SET LOCAL session_replication_role = replica');
      await db.query('UPDATE wallet SET customer_id = $2 WHERE id = $1', [
        fixedWallet,
        created.customerId,
      ]);
      await db.query('COMMIT');
      return created;
    });
  });
  afterAll(async () => {
    expect(await ledgerIsSound(c.w.ids.ledgerA)).toEqual({ unbalanced: 0, drift: 0 });
    await c.close();
  });

  it('grand livre : la caisse et les portefeuilles portent le net', async () => {
    expect(await c.balance(c.session.code)).toBe(NET);
    const [row] = await rows<{ paid: number }>(
      `SELECT (-sum(p.amount))::int AS paid FROM posting p JOIN account a ON a.id = p.account_id
        WHERE a.ledger_id = $1 AND a.purpose = 'WALLET_PAID'`,
      [c.w.ids.ledgerA],
    );
    expect(row!.paid).toBe(NET);
  });

  it('assiette des frais du partenaire : les recharges annulées en sont retirées', async () => {
    expect(await feeBase()).toBe(NET);
  });

  it('console du partenaire : total du jour', async () => {
    const d = await dashboard();
    expect(d.today).toBe(NET);
    expect(d.total).toEqual([{ currency: 'XOF', total: NET, app: 0 }]);
  });

  it('graphiques : recharges, moyens de paiement et UV vendues', async () => {
    expect((await chart('activity')).topups).toEqual({ count: 2, amount: NET });
    expect((await chart('topups')).methods).toEqual([{ method: 'CASH', count: 2, amount: NET }]);
    expect((await chart('field')).uv).toMatchObject({ sold: NET, other: 0, remaining: NET });
  });

  it('couverture d’émission : émis = net, aucun écart', async () => {
    const [row] = await rows<Record<string, number>>(
      `SELECT issued::int, converted::int, wallets_paid::int, gap::int, credited_other::int,
              other_out::int
         FROM issuance_coverage WHERE ledger_id = $1`,
      [c.w.ids.ledgerA],
    );
    expect(row).toEqual({
      issued: NET,
      converted: NET,
      wallets_paid: NET,
      gap: 0,
      credited_other: 0,
      other_out: 0,
    });
  });

  it('relevés des parties : la correction n’y ajoute aucune ligne', async () => {
    const txs = [wrongId, first.reversalTxId, first.correctedTxId, cancelled.reversalTxId];
    for (const kind of ['ORGANIZER', 'OPERATOR']) {
      const party = kind === 'ORGANIZER' ? `?party_id=${c.w.ids.organizerA}` : '';
      const res = await get(
        `/v1/operators/${c.w.ops.a}/events/${c.w.ids.eventA}/statements/${kind}${party}`,
      );
      expect(res.status).toBe(200);
      const seen = res.body.data.map((l: { transaction_id: string }) => l.transaction_id);
      for (const id of txs) expect(seen).not.toContain(id);
    }
  });

  it('historique du festivalier : erronée, annulation et bonne recharge, et leurs liens', async () => {
    const res = await request(c.app.getHttpServer())
      .get(`/v1/me/wallets/${fixedWallet}/transactions`)
      .set(customer.headers);
    expect(res.status).toBe(200);
    const byId = new Map<string, Record<string, unknown>>(
      res.body.data.map((t: { transaction_id: string }) => [t.transaction_id, t]),
    );
    expect(res.body.data).toHaveLength(5);
    const line = (id: string) => byId.get(id)!;
    expect(line(wrongId)).toMatchObject({
      amount: 100_000,
      label: 'Recharge en espèces',
      reverses_id: null,
      reversed_by_id: first.reversalTxId,
    });
    expect(line(first.reversalTxId)).toMatchObject({
      amount: -100_000,
      label: 'Annulation',
      reverses_id: wrongId,
      reversed_by_id: null,
    });
    expect(line(first.correctedTxId!)).toMatchObject({
      amount: 10_000,
      reverses_id: null,
      reversed_by_id: second.reversalTxId,
    });
    expect(line(second.correctedTxId!)).toMatchObject({
      amount: 9_000,
      reverses_id: null,
      reversed_by_id: null,
    });
    // Aucun champ du contrat ne lie la bonne recharge à la mauvaise (question au porteur).
    expect(res.body.data.reduce((sum: number, t: { amount: number }) => sum + t.amount, 0)).toBe(
      9_000,
    );
  });

  it('relevé CSV du festivalier : les lignes se compensent, le solde final est le net', async () => {
    const res = await request(c.app.getHttpServer())
      .get(`/v1/me/wallets/${fixedWallet}/statement`)
      .set(customer.headers);
    expect(res.status).toBe(200);
    const lines = res.text.trim().split('\n');
    expect(lines).toHaveLength(6);
    expect(lines.filter((l) => l.includes('Annulation'))).toHaveLength(2);
    expect(lines.at(-1)!.trim().endsWith('9000')).toBe(true);
  });

  it('annulation un autre jour que la recharge : ni le jour ni l’assiette ne la comptent', async () => {
    const before = { today: (await dashboard()).today, fee: await feeBase() };
    const m = await c.fresh(c.batches.plain);
    await c.activate(m);
    const res = await c.topup(c.topupBody(m, 3_000));
    expect(res.status).toBe(201);
    const txId = String(res.body.transaction_id);
    await withOwner(async (db) => {
      await db.query('BEGIN');
      await db.query('SET LOCAL session_replication_role = replica');
      await db.query(
        `UPDATE journal_transaction SET occurred_at = occurred_at - interval '1 day' WHERE id = $1`,
        [txId],
      );
      await db.query('COMMIT');
    });
    expect(await feeBase()).toBe(before.fee + 3_000);
    await correct(m, txId, null);
    expect(await feeBase()).toBe(before.fee);
    expect((await dashboard()).today).toBe(before.today);
  });

  it('achat « Autre » annulé : hors du total du jour de la console', async () => {
    const before = { today: (await dashboard()).today, fee: await feeBase() };
    const m = await c.fresh(c.batches.plain);
    await c.activate(m);
    const body = c.otherBody(m, 2_000);
    const res = await c.topup(body, { approval: await c.approve(body) });
    expect(res.status).toBe(201);
    expect((await dashboard()).today).toBe(before.today + 2_000);
    // Marque d'annulation seule (sans lignes) : les lecteurs ne regardent que `reverses_id`.
    await withOwner(async (db) => {
      await db.query('BEGIN');
      await db.query('SET LOCAL session_replication_role = replica');
      await db.query(
        `INSERT INTO journal_transaction (operator_id, ledger_id, event_id, type, idempotency_key,
                request_hash, occurred_at, source, reverses_id)
         SELECT operator_id, ledger_id, event_id, 'REVERSAL', 'test:' || id, 'h', now(), 'ONLINE', id
           FROM journal_transaction WHERE id = $1`,
        [res.body.transaction_id],
      );
      await db.query('COMMIT');
    });
    expect((await dashboard()).today).toBe(before.today);
    // SPEC §5.6 ne retire de l'assiette que la recharge en espèces annulée (question au porteur).
    expect(await feeBase()).toBe(before.fee + 2_000);
  });
});
