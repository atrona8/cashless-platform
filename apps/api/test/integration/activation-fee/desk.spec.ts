// Intégration : frais d'activation puis caution de mode C sur le premier crédit payé, au guichet
// et au rattachement (AL WP20 ; FR-032 ; ADR-441 ; SPECIFICATION §5.4, §7.8, §7.9).
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { LedgerEngineService } from '../../../src/ledger/ledger-engine.service';
import { DepositService } from '../../../src/media/lifecycle/deposit.service';
import { createCashWorld, type CashWorld } from '../../support/cash-fixtures';
import { createCustomerWallet, createTestCustomer } from '../../support/fake-customer';
import { withOwner } from '../../support/db';
import {
  activateMedia,
  createBatch,
  creditWallet,
  ledgerIsSound,
  ownerRows as rows,
  tapBody,
  type SeededMedia,
} from '../../support/media-fixtures';
import { mediaState, setActivationFee, takenOn } from './fixtures';

describe('frais d’activation au guichet', () => {
  let c: CashWorld;
  let promoBatch: string;

  const fee = (amount: number | null) => setActivationFee(c.w.ops.a, c.w.ids.eventA, amount);

  beforeAll(async () => {
    c = await createCashWorld();
    promoBatch = await withOwner((db) =>
      createBatch(db, {
        operatorId: c.w.ops.a,
        organizerId: c.w.ids.organizerA,
        eventId: c.w.ids.eventA,
        status: 'ACTIVE',
        preloadPromoAmount: 5000,
      }),
    );
  }, 180_000);
  afterAll(async () => {
    await c.close();
  });
  beforeEach(() => fee(1000));
  afterEach(async () => {
    jest.restoreAllMocks();
    expect(await ledgerIsSound(c.w.ids.ledgerA)).toEqual({ unbalanced: 0, drift: 0 });
  });

  /** Bracelet activé au guichet, sans recharge. */
  async function active(batchId: string): Promise<{ m: SeededMedia; walletId: string }> {
    const m = await c.fresh(batchId);
    const res = await c.activate(m);
    expect(res.status).toBe(201);
    return { m, walletId: res.walletId };
  }

  /** Portefeuille d'un festivalier, chargé hors de tout bracelet. */
  const loaded = (funds: number) =>
    withOwner(async (db) => {
      const customer = await createTestCustomer(db, c.w.ops.a);
      const { walletId } = await createCustomerWallet(db, {
        operatorId: c.w.ops.a,
        ledgerId: c.w.ids.ledgerA,
        customerId: customer.customerId,
        funds,
      });
      return walletId;
    });

  const attach = async (batchId: string, walletId: string) => {
    const m = await c.fresh(batchId);
    const res = await request(c.app.getHttpServer())
      .post('/v1/media/activations')
      .set(c.device.headers)
      .set('Idempotency-Key', randomUUID())
      .set(
        'X-Staff-Authorization',
        `Bearer ${await c.w.idp.staffToken(c.w.cashierA, c.device.deviceId)}`,
      )
      .send({
        tap: tapBody(m, c.next()),
        channel: 'DESK',
        wallet_id: walletId,
        occurred_at: new Date().toISOString(),
      });
    expect(res.status).toBe(201);
    return { m, res };
  };

  it('activation sans recharge : rien n’est pris ni mis DUE', async () => {
    const { m } = await active(c.batches.fromBalance);
    expect(await takenOn(m.id)).toEqual([]);
    expect(await mediaState(m.id)).toEqual({ deposit_status: 'NONE', pending: 1 });
  });

  it('un franc sous le minimum : 422, le minimum est donné, rien n’est écrit', async () => {
    const { m } = await active(c.batches.fromBalance);
    const before = await c.counts();
    const res = await c.topup(c.topupBody(m, 2999));
    expect(res.status).toBe(422);
    expect(res.body).toMatchObject({ code: 'TOPUP_BELOW_MINIMUM', minimum_amount: 3000 });
    expect(await c.counts()).toEqual(before);
    expect(await mediaState(m.id)).toEqual({ deposit_status: 'NONE', pending: 1 });
  });

  it.each([
    [3000, 0],
    [3001, 1],
    [5000, 2000],
  ])('recharge de %d : frais puis caution, %d à dépenser', async (amount, spendable) => {
    const { m } = await active(c.batches.fromBalance);
    const res = await c.topup(c.topupBody(m, amount));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      activation_fee: 1000,
      balance_after: { paid: spendable, spendable },
      deposit: { status: 'HELD', amount: 2000, mode: 'FROM_BALANCE' },
    });
    expect(await takenOn(m.id)).toEqual(['ACTIVATION_FEE:1000', 'DEPOSIT_TAKEN:2000']);
    expect(await mediaState(m.id)).toEqual({ deposit_status: 'HELD', pending: 0 });
  });

  it('frais seuls : règle et version de configuration gardées sur les lignes', async () => {
    const { m } = await active(c.batches.plain);
    expect((await c.topup(c.topupBody(m, 999))).body.minimum_amount).toBe(1000);
    const res = await c.topup(c.topupBody(m, 1000));
    expect(res.status).toBe(201);
    expect(res.body.deposit).toBeNull();
    expect(await takenOn(m.id)).toEqual(['ACTIVATION_FEE:1000']);
    const [line] = await rows<{ versions: number; rules: number }>(
      `SELECT count(t.config_version_id)::int AS versions, count(p.fee_rule_id)::int AS rules
         FROM journal_transaction t JOIN posting p ON p.transaction_id = t.id
         JOIN account a ON a.id = p.account_id AND a.purpose = 'ORG_FFEST'
        WHERE t.type = 'ACTIVATION_FEE' AND t.media_id = $1`,
      [m.id],
    );
    expect(line).toEqual({ versions: 1, rules: 1 });
  });

  it('caution seule, sans règle de frais : minimum 2 000, aucun frais', async () => {
    await fee(null);
    const { m } = await active(c.batches.fromBalance);
    expect((await c.topup(c.topupBody(m, 1999))).body.minimum_amount).toBe(2000);
    const res = await c.topup(c.topupBody(m, 2000));
    expect(res.status).toBe(201);
    expect(res.body.activation_fee).toBeUndefined();
    expect(await takenOn(m.id)).toEqual(['DEPOSIT_TAKEN:2000']);
  });

  it('second crédit : rien de plus, aucun minimum, même après un changement de règle', async () => {
    await fee(null);
    const { m } = await active(c.batches.plain);
    expect((await c.topup(c.topupBody(m, 500))).status).toBe(201);
    await fee(1000);
    const res = await c.topup(c.topupBody(m, 100));
    expect(res.status).toBe(201);
    expect(res.body.activation_fee).toBeUndefined();
    expect(await takenOn(m.id)).toEqual([]);
  });

  it('les crédits offerts ne paient jamais', async () => {
    const { m } = await active(promoBatch);
    const refused = await c.topup(c.topupBody(m, 500));
    expect(refused.body).toMatchObject({ code: 'TOPUP_BELOW_MINIMUM', minimum_amount: 1000 });
    const res = await c.topup(c.topupBody(m, 1000));
    expect(res.status).toBe(201);
    expect(res.body.balance_after).toEqual({ spendable: 5000, paid: 0, promo: 5000 });
  });

  it('activation par la première recharge trop faible : ni activation, ni crédit', async () => {
    await rows('UPDATE event SET activation_modes = $2 WHERE id = $1', [
      c.w.ids.eventA,
      ['DESK', 'FIRST_TOPUP'],
    ]);
    const m = await c.fresh(c.batches.fromBalance);
    const before = await c.counts();
    const res = await c.topup(c.topupBody(m, 2999));
    expect(res.body).toMatchObject({ code: 'TOPUP_BELOW_MINIMUM', minimum_amount: 3000 });
    expect(await c.counts()).toEqual(before);
    expect(await rows('SELECT 1 FROM media_assignment WHERE media_id = $1', [m.id])).toEqual([]);
    const ok = await c.topup(c.topupBody(m, 3000));
    expect(ok.body).toMatchObject({ media_activated: true, activation_fee: 1000 });
    expect(await mediaState(m.id)).toEqual({ deposit_status: 'HELD', pending: 0 });
  });

  it('rejeu de la même clé : même réponse, un seul prélèvement', async () => {
    const { m } = await active(c.batches.fromBalance);
    const key = c.seqKey(c.device);
    const body = c.topupBody(m, 4000);
    const first = await c.topup(body, { key });
    const replay = await c.topup(body, { key });
    expect(replay.body).toEqual(first.body);
    expect(await takenOn(m.id)).toEqual(['ACTIVATION_FEE:1000', 'DEPOSIT_TAKEN:2000']);
  });

  it.each(['ACTIVATION_FEE', 'DEPOSIT_TAKEN'])(
    'panne à l’écriture %s : tout ou rien, puis la reprise prend tout une fois',
    async (failing) => {
      const { m } = await active(c.batches.fromBalance);
      const before = await c.counts();
      const engine = c.app.get(LedgerEngineService, { strict: false });
      const execute = engine.execute.bind(engine);
      jest.spyOn(engine, 'execute').mockImplementation(async (client, command, options) => {
        if (command.type === failing) throw new Error('panne');
        return execute(client, command, options);
      });
      const key = c.seqKey(c.device);
      const body = c.topupBody(m, 4000);
      expect((await c.topup(body, { key })).status).toBe(500);
      expect(await c.counts()).toEqual(before);
      expect(await mediaState(m.id)).toEqual({ deposit_status: 'NONE', pending: 1 });
      jest.restoreAllMocks();
      expect((await c.topup(body, { key })).status).toBe(201);
      expect(await takenOn(m.id)).toEqual(['ACTIVATION_FEE:1000', 'DEPOSIT_TAKEN:2000']);
    },
  );

  describe('rattachement à un portefeuille déjà chargé', () => {
    it('solde payé suffisant : pris au rattachement', async () => {
      const walletId = await loaded(3000);
      const { m, res } = await attach(c.batches.fromBalance, walletId);
      expect(res.body.deposit).toMatchObject({ status: 'HELD', amount: 2000 });
      expect(res.body.wallet.paid).toBe(0);
      expect(await takenOn(m.id)).toEqual(['ACTIVATION_FEE:1000', 'DEPOSIT_TAKEN:2000']);
      expect((await c.topup(c.topupBody(m, 100))).status).toBe(201);
    });

    it('solde insuffisant : rien n’est pris, la recharge suivante couvre les deux', async () => {
      const walletId = await loaded(2999);
      const { m, res } = await attach(c.batches.fromBalance, walletId);
      expect(res.body.deposit).toMatchObject({ status: 'NONE' });
      expect(await takenOn(m.id)).toEqual([]);
      expect((await c.topup(c.topupBody(m, 2999))).body.minimum_amount).toBe(3000);
      expect((await c.topup(c.topupBody(m, 3000))).status).toBe(201);
      expect(await mediaState(m.id)).toEqual({ deposit_status: 'HELD', pending: 0 });
    });

    it('solde offert seulement : rien n’est pris', async () => {
      const walletId = await loaded(0);
      await rows(`UPDATE media_batch SET preload_promo_amount = 5000 WHERE id = $1`, [promoBatch]);
      const { m, res } = await attach(promoBatch, walletId);
      expect(res.body.wallet.promo).toBe(5000);
      expect(await takenOn(m.id)).toEqual([]);
      expect((await mediaState(m.id)).pending).toBe(1);
    });

    it('la route de caution ne prend rien avant le premier crédit payé', async () => {
      const walletId = await loaded(2500);
      const { m } = await attach(c.batches.fromBalance, walletId);
      const deposits = c.app.get(DepositService, { strict: false });
      const state = await deposits.takeDueDeposit(c.w.ops.a, m.id, {
        actorId: null,
        actorRole: null,
        origin: null,
        requestId: null,
      });
      expect(state.status).toBe('NONE');
      const res = await request(c.app.getHttpServer())
        .post(`/v1/media/${m.id}/deposit`)
        .set(c.device.headers)
        .set('Idempotency-Key', randomUUID())
        .set(
          'X-Staff-Authorization',
          `Bearer ${await c.w.idp.staffToken(c.w.cashierA, c.device.deviceId)}`,
        )
        .send({ tap: tapBody(m, c.next()) });
      expect(res.body.status).toBe('NONE');
      expect(await takenOn(m.id)).toEqual([]);
    });
  });

  describe('plusieurs bracelets, remplacement, ancienne caution', () => {
    const attached = async (batchId: string, walletId: string) => {
      const m = await c.fresh(batchId);
      await withOwner((db) =>
        activateMedia(db, {
          operatorId: c.w.ops.a,
          eventId: c.w.ids.eventA,
          walletId,
          mediaIds: [m.id],
        }),
      );
      return m;
    };

    it('deux bracelets à payer sur un portefeuille : minimum = somme, un débit par support', async () => {
      const walletId = await loaded(0);
      const first = await attached(c.batches.plain, walletId);
      const second = await attached(c.batches.fromBalance, walletId);
      expect((await c.topup(c.topupBody(first, 3999))).body.minimum_amount).toBe(4000);
      const res = await c.topup(c.topupBody(first, 4000));
      expect(res.body).toMatchObject({ activation_fee: 2000, deposit: null });
      expect(await takenOn(first.id)).toEqual(['ACTIVATION_FEE:1000']);
      expect(await takenOn(second.id)).toEqual(['ACTIVATION_FEE:1000', 'DEPOSIT_TAKEN:2000']);
    });

    it('remplacement : un bracelet payé ne repaie pas, un bracelet à payer paie encore', async () => {
      const paid = await active(c.batches.plain);
      await c.topup(c.topupBody(paid.m, 1000));
      const due = await active(c.batches.plain);
      for (const [old, pending] of [
        [paid.m, 0],
        [due.m, 1],
      ] as const) {
        const next = await c.fresh(c.batches.plain);
        await withOwner(async (db) => {
          await db.query(`SELECT set_config('app.operator_id', $1, false)`, [c.w.ops.a]);
          await db.query('SELECT replace_media($1, $2)', [old.id, next.id]);
        });
        expect((await mediaState(next.id)).pending).toBe(pending);
      }
    });

    it('caution déjà DUE : recharge acceptée, caution prise quand le solde suffit', async () => {
      await fee(null);
      const { m } = await active(c.batches.fromBalance);
      await rows(`UPDATE media SET deposit_status = 'DUE' WHERE id = $1`, [m.id]);
      const small = await c.topup(c.topupBody(m, 500));
      expect(small.status).toBe(201);
      expect(small.body.deposit).toMatchObject({ status: 'DUE', amount: 2000 });
      expect((await c.topup(c.topupBody(m, 1500))).status).toBe(201);
      expect(await mediaState(m.id)).toEqual({ deposit_status: 'HELD', pending: 0 });
      expect(await takenOn(m.id)).toEqual(['DEPOSIT_TAKEN:2000']);
    });

    it('crédit écrit hors recharge : un portefeuille chargé sans bracelet ne paie rien', async () => {
      const walletId = await loaded(0);
      await withOwner((db) =>
        creditWallet(db, {
          operatorId: c.w.ops.a,
          ledgerId: c.w.ids.ledgerA,
          walletId,
          amount: 5000,
        }),
      );
      const m = await attached(c.batches.plain, walletId);
      expect((await mediaState(m.id)).pending).toBe(1);
    });
  });

  it('autorité à la passerelle : recharge acceptée, rien n’est pris, la marque reste', async () => {
    const { m } = await active(c.batches.plain);
    const authority = (who: string) =>
      rows('UPDATE ledger SET debit_authority = $2 WHERE id = $1', [c.w.ids.ledgerA, who]);
    await authority('EDGE');
    try {
      const res = await c.topup(c.topupBody(m, 500));
      expect(res.status).toBe(201);
      expect(res.body.activation_fee).toBeUndefined();
    } finally {
      await authority('CENTRAL');
    }
    expect(await takenOn(m.id)).toEqual([]);
    expect((await mediaState(m.id)).pending).toBe(1);
  });

  it('lecture d’un bracelet : le minimum est donné avant la saisie, puis disparaît', async () => {
    const tap = async (m: SeededMedia) =>
      (
        await request(c.app.getHttpServer())
          .post('/v1/taps')
          .set(c.device.headers)
          .set('Idempotency-Key', randomUUID())
          .send(tapBody(m, c.next()))
      ).body;
    const fresh = await c.fresh(c.batches.fromBalance);
    expect(await tap(fresh)).toMatchObject({
      result: 'NOT_ACTIVATED',
      minimum_first_credit: 3000,
    });
    const { m } = await active(c.batches.fromBalance);
    expect((await tap(m)).minimum_first_credit).toBe(3000);
    await c.topup(c.topupBody(m, 3000));
    expect((await tap(m)).minimum_first_credit).toBeUndefined();
  });
});
