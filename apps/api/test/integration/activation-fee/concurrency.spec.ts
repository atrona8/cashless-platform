// Ordre des verrous entre premiers crédits (AL WP20, relecture du 27/12/2026) : deux vraies
// connexions, l'une retenue de force entre ses lectures et le prélèvement, l'autre lancée alors.
// Attendu : aucun interblocage (40P01), les deux aboutissent, un seul prélèvement par bracelet.
import { randomUUID } from 'node:crypto';
import { ActivationFeeService } from '../../../src/activation-fee/activation-fee.service';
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
import type { TestTerminal } from '../../support/test-terminal';
import { PspWorld } from '../topups/psp-fixtures';
import { setActivationFee, takenOn } from './fixtures';

jest.setTimeout(120_000);

describe('premiers crédits simultanés : un seul ordre de verrous', () => {
  let p: PspWorld;
  let batch: string;
  let desks: TestTerminal[];
  let taps = 0;

  beforeAll(async () => {
    p = await PspWorld.create();
    batch = await withOwner((db) =>
      createBatch(db, {
        operatorId: p.op,
        organizerId: p.w.ids.organizerA,
        eventId: p.ev.eventId,
        status: 'ACTIVE',
        depositAmount: 2000,
        depositMode: 'FROM_BALANCE',
      }),
    );
    desks = [];
    for (let i = 0; i < 2; i += 1) {
      const t = await p.sw.terminal();
      await p.sw.open(t, p.w.cashierA);
      desks.push(t);
    }
    await setActivationFee(p.op, p.ev.eventId, 1000);
  }, 180_000);
  afterAll(async () => {
    await p.close();
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    expect(await ledgerIsSound(p.ev.ledgerId)).toEqual({ unbalanced: 0, drift: 0 });
  });

  const fresh = (): Promise<SeededMedia> =>
    withOwner(
      async (db) =>
        (
          await seedPersonalizedMedia(db, {
            operatorId: p.op,
            batchId: batch,
            kmsKeyRef: p.w.keyRef.a,
            count: 1,
          })
        )[0]!,
    );

  /** Portefeuille déjà chargé d'un franc (lignes de solde présentes) et `count` bracelets. */
  async function wallet(count: number) {
    const w = await p.wallet({ funds: 1 });
    const media: SeededMedia[] = [];
    for (let i = 0; i < count; i += 1) {
      const m = await fresh();
      await withOwner((db) =>
        activateMedia(db, {
          operatorId: p.op,
          eventId: p.ev.eventId,
          walletId: w.walletId,
          mediaIds: [m.id],
        }),
      );
      media.push(m);
    }
    // Ordre des identifiants : le cas qui fermait le cycle présente le plus grand.
    media.sort((a, b) => a.id.localeCompare(b.id));
    return { ...w, media };
  }

  const desk = (terminal: number, m: SeededMedia, amount = 10_000) =>
    p.desk(desks[terminal]!, 'POST', '/topups/desk', p.w.cashierA, {
      amount,
      currency: 'XOF',
      occurred_at: new Date().toISOString(),
      tap: tapBody(m, (taps += 1)),
      method: 'CASH',
    });
  const attach = (terminal: number, m: SeededMedia, walletId: string) =>
    p.desk(
      desks[terminal]!,
      'POST',
      '/media/activations',
      p.w.cashierA,
      {
        tap: tapBody(m, (taps += 1)),
        channel: 'DESK',
        wallet_id: walletId,
        occurred_at: new Date().toISOString(),
      },
      randomUUID(),
    );

  /**
   * Retient le premier geste à `ActivationFeeService.open` : juste avant (guichet et
   * rattachement : leurs bracelets sont lus) ou juste après (PSP : ses verrous sont pris),
   * lance le second, attend qu'il soit bloqué, garde la retenue plus que `deadlock_timeout`.
   */
  async function held<A, B>(
    first: () => Promise<A>,
    second: () => Promise<B>,
    when: 'before' | 'after' = 'before',
  ): Promise<[A, B]> {
    let release!: () => void;
    const gate = new Promise<void>((done) => (release = done));
    let reached!: () => void;
    const arrived = new Promise<void>((done) => (reached = done));
    const original = ActivationFeeService.prototype.open;
    let calls = 0;
    jest.spyOn(ActivationFeeService.prototype, 'open').mockImplementation(async function (
      this: ActivationFeeService,
      ...args
    ) {
      const mine = (calls += 1) === 1;
      const due = when === 'after' ? await original.apply(this, args) : null;
      if (mine) {
        reached();
        await gate;
      }
      return due ?? original.apply(this, args);
    });
    const a = first();
    await arrived;
    const b = second();
    for (let i = 0; i < 100; i += 1) {
      const [row] = await ownerRows<{ n: number }>(
        `SELECT count(*)::int AS n FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock'
            AND query ILIKE '%activation%'`,
      );
      if (row!.n > 0) break;
      await new Promise((done) => setTimeout(done, 50));
    }
    await new Promise((done) => setTimeout(done, 1500));
    release();
    return Promise.all([a, b]);
  }

  const once = async (media: SeededMedia[]) => {
    for (const m of media)
      expect(await takenOn(m.id)).toEqual(['ACTIVATION_FEE:1000', 'DEPOSIT_TAKEN:2000']);
  };

  it.each([1, 2])('guichet puis PSP, %d bracelet(s) : 201 et CREDITED', async (count) => {
    const w = await wallet(count);
    const t = await p.topup({ wallet: w, amount: 10_000 });
    const [counter, paid] = await held(
      () => desk(0, w.media[count - 1]!),
      () => p.pay(t.row),
    );
    expect([counter.status, paid.outcome]).toEqual([201, 'CREDITED']);
    await once(w.media);
  });

  it.each([1, 2])('PSP puis guichet, %d bracelet(s) : CREDITED et 201', async (count) => {
    const w = await wallet(count);
    const t = await p.topup({ wallet: w, amount: 10_000 });
    const [paid, counter] = await held(
      () => p.pay(t.row),
      () => desk(0, w.media[count - 1]!),
      'after',
    );
    expect([paid.outcome, counter.status]).toEqual(['CREDITED', 201]);
    await once(w.media);
  });

  it.each([1, 2])('deux guichets, %d bracelet(s) : deux 201', async (count) => {
    const w = await wallet(count);
    const [a, b] = await held(
      () => desk(0, w.media[0]!),
      () => desk(1, w.media[count - 1]!),
    );
    expect([a.status, b.status]).toEqual([201, 201]);
    await once(w.media);
  });

  it.each([1, 2])('rattachement puis PSP, %d bracelet(s) déjà là', async (count) => {
    const w = await wallet(count);
    const t = await p.topup({ wallet: w, amount: 10_000 });
    const added = await fresh();
    const [attached, paid] = await held(
      () => attach(0, added, w.walletId),
      () => p.pay(t.row),
    );
    expect([attached.status, paid.outcome]).toEqual([201, 'CREDITED']);
    await once([...w.media, added]);
  });

  it.each([1, 2])('PSP puis rattachement, %d bracelet(s) déjà là', async (count) => {
    const w = await wallet(count);
    const t = await p.topup({ wallet: w, amount: 10_000 });
    const added = await fresh();
    const [paid, attached] = await held(
      () => p.pay(t.row),
      () => attach(0, added, w.walletId),
      'after',
    );
    expect([paid.outcome, attached.status]).toEqual(['CREDITED', 201]);
    // Rattaché après : le solde payé restant couvre ses frais et sa caution.
    await once([...w.media, added]);
  });

  // Rattachement validé entre le verrou des bracelets et celui du portefeuille : tout est repris.
  it('bracelet rattaché pendant le verrouillage : il est verrouillé aussi', async () => {
    const w = await wallet(1);
    const added = await fresh();
    await withOwner(async (holder) => {
      await holder.query('BEGIN');
      await holder.query(`SELECT set_config('app.operator_id', $1, true)`, [p.op]);
      await holder.query(`SELECT pg_advisory_xact_lock(hashtextextended('activation:' || $1, 0))`, [
        w.walletId,
      ]);
      await withOwner(async (locker) => {
        await locker.query('BEGIN');
        await locker.query(`SELECT set_config('app.operator_id', $1, true)`, [p.op]);
        const locking = locker.query('SELECT lock_activation($1)', [w.walletId]);
        await new Promise((done) => setTimeout(done, 500));
        await activateMedia(holder, {
          operatorId: p.op,
          eventId: p.ev.eventId,
          walletId: w.walletId,
          mediaIds: [added.id],
        });
        await holder.query('COMMIT');
        await locking;
        await expect(
          holder.query('SELECT 1 FROM media WHERE id = $1 FOR UPDATE NOWAIT', [added.id]),
        ).rejects.toMatchObject({ code: '55P03' });
        await locker.query('ROLLBACK');
      });
    });
  });
});
