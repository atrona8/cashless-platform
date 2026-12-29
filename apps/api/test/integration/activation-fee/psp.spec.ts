// Intégration : frais d'activation et caution de mode C sur une recharge PSP, et concurrence entre
// premiers crédits (AL WP20 ; FR-032 ; ADR-441 ; SPECIFICATION §5.3, §5.4).
import { LedgerEngineService } from '../../../src/ledger/ledger-engine.service';
import { withOwner } from '../../support/db';
import {
  activateMedia,
  createBatch,
  ledgerIsSound,
  ownerRows,
  seedPersonalizedMedia,
  tapBody,
  type SeededMedia,
} from '../../support/media-fixtures';
import { PspWorld } from '../topups/psp-fixtures';
import { mediaState, setActivationFee, takenOn } from './fixtures';

describe('frais d’activation et recharges PSP', () => {
  let p: PspWorld;
  let plain: string;
  let fromBalance: string;
  let taps = 0;

  const fee = (amount: number | null) => setActivationFee(p.op, p.ev.eventId, amount);

  beforeAll(async () => {
    p = await PspWorld.create();
    await withOwner(async (db) => {
      const base = {
        operatorId: p.op,
        organizerId: p.w.ids.organizerA,
        eventId: p.ev.eventId,
        status: 'ACTIVE' as const,
      };
      plain = await createBatch(db, base);
      fromBalance = await createBatch(db, {
        ...base,
        depositAmount: 2000,
        depositMode: 'FROM_BALANCE',
      });
    });
  }, 180_000);
  afterAll(async () => {
    await p.close();
  });
  beforeEach(() => fee(1000));
  afterEach(async () => {
    expect(await ledgerIsSound(p.ev.ledgerId)).toEqual({ unbalanced: 0, drift: 0 });
  });

  const fresh = (batchId: string): Promise<SeededMedia> =>
    withOwner(
      async (db) =>
        (
          await seedPersonalizedMedia(db, {
            operatorId: p.op,
            batchId,
            kmsKeyRef: p.w.keyRef.a,
            count: 1,
          })
        )[0]!,
    );

  const attach = async (batchId: string, walletId: string) => {
    const m = await fresh(batchId);
    await withOwner((db) =>
      activateMedia(db, {
        operatorId: p.op,
        eventId: p.ev.eventId,
        walletId,
        mediaIds: [m.id],
      }),
    );
    return m;
  };

  async function bracelet(batchId: string) {
    const wallet = await p.wallet();
    return { wallet, m: await attach(batchId, wallet.walletId) };
  }

  const request = (who: Awaited<ReturnType<PspWorld['wallet']>>, amount: number) =>
    p.cust(who.customer, 'POST', '/topups/psp', p.body(who.walletId, { amount }));

  it('demande sous le minimum : 422 avec le minimum, aucune recharge créée', async () => {
    const { wallet } = await bracelet(fromBalance);
    const res = await request(wallet, 2999);
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('TOPUP_BELOW_MINIMUM');
    // Net à couvrir 3 000 ; le minimum à payer comprend les frais du moyen s'ils sont au client.
    expect(Number(res.body.minimum_amount)).toBeGreaterThanOrEqual(3000);
    expect(await p.count('SELECT 1 FROM psp_topup WHERE wallet_id = $1', [wallet.walletId])).toBe(
      0,
    );
    expect((await request(wallet, Number(res.body.minimum_amount))).status).toBe(201);
  });

  it('paiement confirmé : frais puis caution sur ce crédit, marque posée', async () => {
    const { wallet, m } = await bracelet(fromBalance);
    const t = await p.topup({ wallet, amount: 10000 });
    expect((await p.pay(t.row)).outcome).toBe('CREDITED');
    expect(await takenOn(m.id)).toEqual(['ACTIVATION_FEE:1000', 'DEPOSIT_TAKEN:2000']);
    expect(await mediaState(m.id)).toEqual({ deposit_status: 'HELD', pending: 0 });
    const net = Number(
      (await p.read(t.row.topupId))!.amount - (await p.read(t.row.topupId))!.feeAmount!,
    );
    expect(await p.paidBalance(wallet.walletId)).toBe(net - 3000);
  });

  it('panne à la caution : ni crédit ni frais, la recharge reste à créditer', async () => {
    const { wallet, m } = await bracelet(fromBalance);
    const t = await p.topup({ wallet, amount: 10000 });
    const engine = p.sw.api.app.get(LedgerEngineService, { strict: false });
    const execute = engine.execute.bind(engine);
    const spy = jest
      .spyOn(engine, 'execute')
      .mockImplementation(async (client, command, options) => {
        if (command.type === 'DEPOSIT_TAKEN') throw new Error('panne');
        return execute(client, command, options);
      });
    await expect(p.pay(t.row)).rejects.toThrow('panne');
    spy.mockRestore();
    expect(await p.transactions(t.row.topupId)).toEqual([]);
    expect(await takenOn(m.id)).toEqual([]);
    expect((await p.read(t.row.topupId))!.status).toBe('PENDING');
    expect((await p.pay(t.row)).outcome).toBe('CREDITED');
    expect(await takenOn(m.id)).toEqual(['ACTIVATION_FEE:1000', 'DEPOSIT_TAKEN:2000']);
  });

  it('encaissé mais sous le minimum (règle changée) : rien d’écrit, FAILED, anomalie à rendre', async () => {
    await fee(null);
    const { wallet, m } = await bracelet(plain);
    const t = await p.topup({ wallet, amount: 500 });
    await fee(1000);
    const before = (await p.anomalies('PSP_TOPUP_NOT_CREDITED')).length;
    await p.pay(t.row);
    expect(await p.transactions(t.row.topupId)).toEqual([]);
    expect(await takenOn(m.id)).toEqual([]);
    expect(await mediaState(m.id)).toEqual({ deposit_status: 'NONE', pending: 1 });
    expect(await p.read(t.row.topupId)).toMatchObject({
      status: 'FAILED',
      failureReason: 'BELOW_MINIMUM',
    });
    const anomalies = await p.anomalies('PSP_TOPUP_NOT_CREDITED');
    expect(anomalies).toHaveLength(before + 1);
    expect(anomalies[anomalies.length - 1]!.amount).toBe('500');
  });

  /** Paiement encaissé mais sous le minimum : recharge FAILED, anomalie ouverte. */
  async function refusedPayment() {
    await fee(null);
    const { wallet, m } = await bracelet(plain);
    const t = await p.topup({ wallet, amount: 500 });
    await fee(1000);
    expect((await p.pay(t.row)).outcome).not.toBe('CREDITED');
    return { wallet, m, t };
  }
  /** La recharge ne garde plus `anomaly_id` une fois créditée : l'identifiant se lit avant. */
  const anomalyIdOf = async (topupId: string) =>
    (
      await ownerRows<{ anomaly_id: string }>(
        'SELECT anomaly_id FROM psp_topup WHERE psp_topup_id = $1',
        [topupId],
      )
    )[0]!.anomaly_id;
  const anomaly = async (id: string) =>
    (
      await ownerRows<{ status: string; resolution_tx_id: string | null }>(
        'SELECT status, resolution_tx_id FROM anomaly WHERE id = $1',
        [id],
      )
    )[0]!;

  describe('renvoi de la notification après un refus « sous le minimum » (ADR-441, point 6)', () => {
    it('minimum devenu atteint : crédité, anomalie fermée avec l’écriture', async () => {
      const { m, t } = await refusedPayment();
      const id = await anomalyIdOf(t.row.topupId);
      expect((await anomaly(id)).status).toBe('OPEN');
      await fee(null);
      expect((await p.pay(t.row)).outcome).toBe('CREDITED');
      expect(await p.transactions(t.row.topupId)).toHaveLength(1);
      expect((await anomaly(id)).status).toBe('RESOLVED');
      expect((await anomaly(id)).resolution_tx_id).not.toBeNull();
      expect(await takenOn(m.id)).toEqual([]);
    });

    it('frais payés entre-temps : crédité, rien repris', async () => {
      const { m, t } = await refusedPayment();
      const id = await anomalyIdOf(t.row.topupId);
      const pay = await desk();
      expect((await pay(m, 2000)).status).toBe(201);
      expect((await p.pay(t.row)).outcome).toBe('CREDITED');
      expect(await takenOn(m.id)).toEqual(['ACTIVATION_FEE:1000']);
      expect((await anomaly(id)).status).toBe('RESOLVED');
    });

    it('anomalie déjà fermée (somme rendue) : jamais de crédit', async () => {
      const { m, t } = await refusedPayment();
      await ownerRows(
        `UPDATE anomaly SET status = 'RESOLVED'
          WHERE id = (SELECT anomaly_id FROM psp_topup WHERE psp_topup_id = $1)`,
        [t.row.topupId],
      );
      await fee(null);
      expect((await p.pay(t.row)).outcome).not.toBe('CREDITED');
      expect(await p.transactions(t.row.topupId)).toEqual([]);
      expect(await takenOn(m.id)).toEqual([]);
      expect((await p.read(t.row.topupId))!.status).toBe('FAILED');
    });

    it('deux renvois simultanés : un seul crédit', async () => {
      const { t } = await refusedPayment();
      await fee(null);
      const outcomes = await Promise.all([p.pay(t.row), p.pay(t.row)]);
      expect(outcomes.filter((o) => o.outcome === 'CREDITED')).toHaveLength(1);
      expect(await p.transactions(t.row.topupId)).toHaveLength(1);
    });
  });

  // Frais du moyen au client : le minimum à PAYER couvre frais et caution APRÈS ces frais.
  it('minimum à payer exact quand le client supporte les frais du moyen', async () => {
    const settings = (bearer: string) =>
      ownerRows(
        `INSERT INTO config_version (operator_id, scope_type, scope_id, version, valid_from, settings)
         SELECT $1, 'EVENT', $2, 0, clock_timestamp(),
                coalesce((SELECT settings FROM config_version
                           WHERE scope_type = 'EVENT' AND scope_id = $2
                           ORDER BY version DESC LIMIT 1), '{}'::jsonb)
                || jsonb_build_object('psp_fee_bearer', $3::text)`,
        [p.op, p.ev.eventId, bearer],
      );
    await settings('CUSTOMER');
    try {
      const { wallet } = await bracelet(fromBalance);
      const low = await request(wallet, 3000);
      // 3 046 - 1,5 % arrondi = 3 000.
      expect([low.status, Number(low.body.minimum_amount)]).toEqual([422, 3046]);
      expect((await request(wallet, 3045)).status).toBe(422);
      expect((await request(wallet, 3046)).status).toBe(201);
    } finally {
      await settings('ORGANIZER');
    }
  });

  it('deux premiers crédits simultanés : un seul prélèvement', async () => {
    const { wallet, m } = await bracelet(fromBalance);
    const first = await p.topup({ wallet, amount: 10000 });
    const second = await p.topup({ wallet, amount: 10000 });
    const outcomes = await Promise.all([p.pay(first.row), p.pay(second.row)]);
    expect(outcomes.map((o) => o.outcome)).toEqual(['CREDITED', 'CREDITED']);
    expect(await takenOn(m.id)).toEqual(['ACTIVATION_FEE:1000', 'DEPOSIT_TAKEN:2000']);
  });

  // Ordre des verrous : le bracelet avant les soldes, comme au guichet (sinon interblocage).
  it('le paiement attend le bracelet sans tenir aucun solde', async () => {
    // Solde déjà présent : sans ligne de solde, le verrou demandé plus bas ne prouverait rien.
    const wallet = await p.wallet({ funds: 1 });
    const m = await attach(fromBalance, wallet.walletId);
    const t = await p.topup({ wallet, amount: 10000 });
    let paid: ReturnType<PspWorld['pay']> | undefined;
    await withOwner(async (holder) => {
      await holder.query('BEGIN');
      await holder.query('SELECT 1 FROM media WHERE id = $1 FOR UPDATE', [m.id]);
      const { pid } = (await holder.query<{ pid: number }>('SELECT pg_backend_pid() AS pid'))
        .rows[0]!;
      paid = p.pay(t.row);
      try {
        const waiting = async () =>
          (
            await ownerRows<{ n: number }>(
              // Les seuls bloqués par CE verrou : d'autres suites jouent sur la même base.
              'SELECT count(*)::int AS n FROM pg_stat_activity WHERE $1 = ANY (pg_blocking_pids(pid))',
              [pid],
            )
          )[0]!.n;
        for (let i = 0; i < 100 && (await waiting()) === 0; i += 1)
          await new Promise((done) => setTimeout(done, 50));
        expect(await waiting()).toBe(1);
        await expect(
          holder.query(
            `SELECT 1 FROM account_balance ab JOIN account a ON a.id = ab.account_id
              WHERE a.wallet_id = $1 FOR UPDATE OF ab NOWAIT`,
            [wallet.walletId],
          ),
        ).resolves.toMatchObject({ rowCount: 1 });
      } finally {
        await holder.query('ROLLBACK');
      }
    });
    expect((await paid!).outcome).toBe('CREDITED');
  });

  const desk = async () => {
    const t = await p.sw.terminal();
    await p.sw.open(t, p.w.cashierA);
    return (m: SeededMedia, amount: number) =>
      p.desk(t, 'POST', '/topups/desk', p.w.cashierA, {
        amount,
        currency: 'XOF',
        occurred_at: new Date().toISOString(),
        tap: tapBody(m, (taps += 1)),
        method: 'CASH',
      });
  };

  it('guichet contre PSP sur le même premier crédit : un seul prélèvement', async () => {
    const pay = await desk();
    for (let round = 0; round < 5; round += 1) {
      const { wallet, m } = await bracelet(fromBalance);
      const t = await p.topup({ wallet, amount: 10000 });
      const [counter, outcome] = await Promise.all([pay(m, 5000), p.pay(t.row)]);
      expect(counter.status).toBe(201);
      expect(outcome.outcome).toBe('CREDITED');
      expect(await takenOn(m.id)).toEqual(['ACTIVATION_FEE:1000', 'DEPOSIT_TAKEN:2000']);
    }
  }, 120_000);

  it('rattachement contre crédit : le second bracelet paie une fois, ou reste à payer', async () => {
    const pay = await desk();
    for (let round = 0; round < 5; round += 1) {
      const { wallet, m } = await bracelet(plain);
      const t = await p.topup({ wallet, amount: 10000 });
      const [outcome, second] = await Promise.all([p.pay(t.row), attach(plain, wallet.walletId)]);
      expect(outcome.outcome).toBe('CREDITED');
      expect(await takenOn(m.id)).toEqual(['ACTIVATION_FEE:1000']);
      const state = await mediaState(second.id);
      expect(await takenOn(second.id)).toEqual(state.pending === 1 ? [] : ['ACTIVATION_FEE:1000']);
      // Ce qui reste à payer part au crédit suivant, une seule fois.
      expect((await pay(m, 1000)).status).toBe(201);
      expect((await pay(m, 1000)).status).toBe(201);
      expect(await takenOn(second.id)).toEqual(['ACTIVATION_FEE:1000']);
    }
  }, 120_000);

  it('confirmé après la fin des ventes : crédité en entier, sans frais ni caution', async () => {
    const { wallet, m } = await bracelet(fromBalance);
    const t = await p.topup({ wallet, amount: 500 });
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [p.op]);
      await db.query(`SELECT set_event_status($1, 'CLOSING', $2)`, [
        p.ev.eventId,
        p.w.operatorAdminA.userId,
      ]);
    });
    expect((await p.pay(t.row)).outcome).toBe('CREDITED');
    expect(await takenOn(m.id)).toEqual([]);
    const row = (await p.read(t.row.topupId))!;
    expect(await p.paidBalance(wallet.walletId)).toBe(Number(row.amount - row.feeAmount!));
    expect((await mediaState(m.id)).deposit_status).toBe('NONE');
  });
});
