// Intégration : activation à la première recharge au guichet (AL WP17 ; FR-028 ; SPEC §7.8,
// plan P12). La recharge et l'activation (canal `FIRST_TOPUP`) sont UNE transaction : les deux, ou
// aucune.
import { randomBytes, randomUUID } from 'node:crypto';
import { TenantTx } from '../../../src/db/tenant-tx';
import type { DeviceContext } from '../../../src/device-identity/device-identity.port';
import { LedgerEngineService } from '../../../src/ledger/ledger-engine.service';
import {
  ActivationService,
  TraceNotConfirmed,
} from '../../../src/media/lifecycle/activation.service';
import { DepositService } from '../../../src/media/lifecycle/deposit.service';
import { TapService } from '../../../src/media/taps/tap.service';
import { parseTap } from '../../../src/media/taps/taps.dto';
import { DeviceSeqRegistry } from '../../../src/payments/device-seq-registry';
import { DeskTopupService } from '../../../src/topups/desk/desk-topup.service';
import { createCashWorld, type CashWorld } from '../../support/cash-fixtures';
import { withOwner } from '../../support/db';
import {
  createBatch,
  ledgerIsSound,
  ownerRows as rows,
  seedPersonalizedMedia,
  tapBody,
  type SeededMedia,
} from '../../support/media-fixtures';

describe('activation à la première recharge', () => {
  let c: CashWorld;
  let promoBatch: string;

  const modes = (values: string[]) =>
    rows('UPDATE event SET activation_modes = $2 WHERE id = $1', [c.w.ids.eventA, values]);

  beforeAll(async () => {
    c = await createCashWorld({ eventStaff: true });
    await withOwner(async (db) => {
      promoBatch = await createBatch(db, {
        operatorId: c.w.ops.a,
        organizerId: c.w.ids.organizerA,
        eventId: c.w.ids.eventA,
        status: 'ACTIVE',
        preloadPromoAmount: 500,
      });
    });
  });
  afterAll(async () => {
    await c.close();
  });
  beforeEach(async () => {
    await modes(['DESK', 'FIRST_TOPUP']);
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    expect(await ledgerIsSound(c.w.ids.ledgerA)).toEqual({ unbalanced: 0, drift: 0 });
  });

  const issued = (batchId: string) =>
    withOwner(
      async (db) =>
        (
          await seedPersonalizedMedia(db, {
            operatorId: c.w.ops.a,
            batchId,
            kmsKeyRef: c.w.keyRef.a,
            count: 1,
            status: 'ISSUED',
          })
        )[0]!,
    );

  /** Tout ce que l'activation et la recharge écrivent, pour ce bracelet et pour le grand livre. */
  const state = async (m: SeededMedia) => {
    const [row] = await rows<{ wallets: number; taps: number; [column: string]: unknown }>(
      `SELECT m.status, m.wallet_id, m.deposit_status, m.deposit_held::int AS deposit_held,
              m.last_counter::int AS last_counter,
              (SELECT count(*)::int FROM media_assignment a WHERE a.media_id = m.id) AS assignments,
              (SELECT count(*)::int FROM media_tap t WHERE t.media_id = m.id) AS taps,
              (SELECT count(*)::int FROM media_status_history h WHERE h.media_id = m.id) AS history,
              (SELECT count(*)::int FROM audit_log l
                 WHERE l.object_id::text = m.id::text) AS audits,
              (SELECT count(*)::int FROM wallet w WHERE w.ledger_id = $2) AS wallets
         FROM media m WHERE m.id = $1`,
      [m.id, c.w.ids.ledgerA],
    );
    return { ...row!, ...(await c.counts()) };
  };

  const refusedUntouched = async (
    m: SeededMedia,
    status: number,
    code: string,
    body: object = c.topupBody(m, 5000),
  ) => {
    const before = await state(m);
    const res = await c.topup(body);
    expect({ status: res.status, code: res.body.code }).toEqual({ status, code });
    expect(await state(m)).toEqual(before);
    return res;
  };

  const walletLines = (walletId: string) =>
    rows<{ purpose: string; balance: number }>(
      `SELECT a.purpose, (-ab.balance)::int AS balance FROM account a
         JOIN account_balance ab ON ab.account_id = a.id WHERE a.wallet_id = $1 ORDER BY a.purpose`,
      [walletId],
    );

  it.each(['ISSUED', 'PERSONALIZED'] as const)(
    'mode admis, bracelet %s : recharge et activation FIRST_TOPUP dans la même opération',
    async (from) => {
      const m = from === 'ISSUED' ? await issued(c.batches.plain) : await c.fresh(c.batches.plain);
      const res = await c.topup(c.topupBody(m, 5000));
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        media_activated: true,
        amount: 5000,
        deposit: null,
        balance_after: { spendable: 5000, paid: 5000, promo: 0 },
      });
      const walletId = res.body.wallet_id as string;
      expect(await state(m)).toMatchObject({
        status: 'ACTIVE',
        wallet_id: walletId,
        assignments: 1,
        taps: 1,
      });
      expect(
        await rows('SELECT transaction_id FROM media_tap WHERE media_id = $1', [m.id]),
      ).toEqual([{ transaction_id: res.body.transaction_id }]);
      expect(
        await rows(
          `SELECT actor_id, reason FROM media_status_history
            WHERE media_id = $1 AND to_status = 'ACTIVE'`,
          [m.id],
        ),
      ).toEqual([{ actor_id: c.w.cashierA.userId, reason: 'ACTIVATION:FIRST_TOPUP' }]);
      expect(
        await rows(
          `SELECT actor_id, after->>'channel' AS channel, after->>'wallet_id' AS wallet
             FROM audit_log WHERE action = 'MEDIA_ACTIVATED' AND object_id = $1`,
          [m.id],
        ),
      ).toEqual([{ actor_id: c.w.cashierA.userId, channel: 'FIRST_TOPUP', wallet: walletId }]);
      // Aucun frais d’activation : la recharge est la seule écriture sur ce portefeuille.
      expect(
        await rows(
          `SELECT DISTINCT t.type FROM journal_transaction t
             JOIN posting p ON p.transaction_id = t.id
             JOIN account a ON a.id = p.account_id WHERE a.wallet_id = $1`,
          [walletId],
        ),
      ).toEqual([{ type: 'TOPUP_CASH' }]);
      expect(await walletLines(walletId)).toEqual([{ purpose: 'WALLET_PAID', balance: 5000 }]);
    },
  );

  it('rejeu de la même clé : même réponse, ni seconde écriture ni seconde activation', async () => {
    const m = await issued(c.batches.plain);
    const key = c.seqKey(c.device);
    const body = c.topupBody(m, 3000);
    const first = await c.topup(body, { key });
    expect(first.body.media_activated).toBe(true);
    const before = await state(m);
    const replay = await c.topup(body, { key });
    expect(replay.status).toBe(201);
    expect(replay.headers['idempotency-replayed']).toBe('true');
    expect(replay.body).toEqual(first.body);
    expect(await state(m)).toEqual(before);
  });

  it('seconde recharge du bracelet activé : media_activated faux', async () => {
    const m = await issued(c.batches.plain);
    await c.topup(c.topupBody(m, 1000));
    const res = await c.topup(c.topupBody(m, 2000));
    expect(res.status).toBe(201);
    expect(res.body.media_activated).toBe(false);
    expect(await state(m)).toMatchObject({ assignments: 1 });
  });

  it('crédits offerts du lot posés par l’activation, dans le solde rendu', async () => {
    const m = await issued(promoBatch);
    const res = await c.topup(c.topupBody(m, 2000));
    expect(res.status).toBe(201);
    expect(res.body.balance_after).toEqual({ spendable: 2500, paid: 2000, promo: 500 });
  });

  // ADR-441, SPEC §7.9 : la caution est prise sur ce premier crédit (avant : DUE, puis prise).
  it('caution prélevée sur le solde : prise sur la première recharge', async () => {
    const m = await issued(c.batches.fromBalance);
    const res = await c.topup(c.topupBody(m, 5000));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      media_activated: true,
      deposit: { status: 'HELD', amount: 2000, mode: 'FROM_BALANCE' },
    });
    expect(await state(m)).toMatchObject({ deposit_status: 'HELD', deposit_held: 2000 });
    expect(await walletLines(res.body.wallet_id as string)).toContainEqual({
      purpose: 'WALLET_PAID',
      balance: 3000,
    });
  });

  it('recharge « Autre » : active aussi, photo comprise, une seule fois', async () => {
    const m = await issued(c.batches.plain);
    const png = [
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ',
      'AAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==',
    ].join('');
    const res = await c.topup(
      c.otherBody(m, 20000, {
        proof: { kind: 'PHOTO', media_type: 'image/png', content_base64: png },
      }),
    );
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ method: 'OTHER', media_activated: true });
    expect(await state(m)).toMatchObject({ status: 'ACTIVE', assignments: 1, taps: 1 });
  });

  it('mode non admis par l’événement : refus d’aujourd’hui, rien d’écrit', async () => {
    await modes(['DESK']);
    await refusedUntouched(await issued(c.batches.plain), 422, 'MEDIA_NOT_ACTIVATED');
  });

  it('caution à payer à part : refus d’aujourd’hui, rien d’écrit', async () => {
    await refusedUntouched(await issued(c.batches.separate), 422, 'MEDIA_NOT_ACTIVATED');
  });

  it.each([
    ['BLACKLISTED', 'MEDIA_BLOCKED'],
    ['SUSPENDED', 'MEDIA_BLOCKED'],
    ['RETIRED', 'MEDIA_RETIRED'],
  ])('bracelet %s : refus d’aujourd’hui, rien d’écrit', async (status, code) => {
    const m = await c.fresh(c.batches.plain);
    await c.activate(m);
    await rows('UPDATE media SET status = $2 WHERE id = $1', [m.id, status]);
    await refusedUntouched(m, 422, code);
  });

  it('signature absente sur un bracelet neuf : refus, ni trace ni écriture', async () => {
    const m = await issued(c.batches.plain);
    await refusedUntouched(
      m,
      422,
      'MEDIA_SIGNATURE_MISSING',
      c.topupBody(m, 5000, { tap: tapBody(m, c.next(), { originality_signature: undefined }) }),
    );
  });

  // ------------------------------------------------- lecture suspecte : trace validée (SPEC §7.6)

  const traces = (m: SeededMedia) =>
    rows<{ kind: string }>('SELECT kind FROM anomaly WHERE media_id = $1 ORDER BY kind', [m.id]);
  /** Passage antérieur au même compteur (bracelet `POOL` remis en service). */
  const seen = (m: SeededMedia, counter: number) =>
    rows(
      `INSERT INTO media_tap (operator_id, media_id, counter, nfc_uid, occurred_at, mode)
       VALUES ($1, $2, $3, $4, clock_timestamp(), 'ONLINE')`,
      [c.w.ops.a, m.id, counter, Buffer.from(m.uid, 'hex')],
    );

  const suspects: [string, string, string, (m: SeededMedia) => Promise<object>][] = [
    [
      'compteur déjà vu',
      'MEDIA_CLONE_SUSPECTED',
      'COUNTER_DUPLICATE',
      async (m) => {
        const counter = c.next();
        await seen(m, counter);
        return c.topupBody(m, 5000, { tap: tapBody(m, counter) });
      },
    ],
    [
      'autre puce (UID)',
      'MEDIA_UID_MISMATCH',
      'UID_MISMATCH',
      async (m) =>
        c.topupBody(m, 5000, { tap: tapBody(m, c.next(), { nfc_uid: '04aabbccddeeff' }) }),
    ],
    [
      'autre signature',
      'MEDIA_SIGNATURE_MISMATCH',
      'SIGNATURE_MISMATCH',
      async (m) =>
        c.topupBody(m, 5000, {
          tap: tapBody(m, c.next(), { originality_signature: randomBytes(32).toString('hex') }),
        }),
    ],
  ];

  describe.each(['ISSUED', 'PERSONALIZED'] as const)('bracelet %s', (from) => {
    it.each(suspects)(
      '%s : %s, liste noire et anomalie validées, ni activation ni recharge',
      async (_name, code, kind, body) => {
        const m =
          from === 'ISSUED' ? await issued(c.batches.plain) : await c.fresh(c.batches.plain);
        const sent = await body(m);
        const before = await state(m);
        const key = c.seqKey(c.device);
        const res = await c.topup(sent, { key });
        expect({ status: res.status, code: res.body.code }).toEqual({ status: 422, code });
        const after = await state(m);
        expect(after).toMatchObject({
          status: 'BLACKLISTED',
          wallet_id: null,
          assignments: 0,
          wallets: before.wallets,
          journal: before.journal,
          sessionTx: before.sessionTx,
          consumedTaps: before.consumedTaps,
          taps: before.taps,
        });
        expect(await traces(m)).toEqual([{ kind }]);
        expect(
          await rows(
            `SELECT actor_id, reason FROM media_status_history
              WHERE media_id = $1 AND to_status = 'BLACKLISTED'`,
            [m.id],
          ),
        ).toEqual([
          {
            actor_id: c.w.cashierA.userId,
            reason: `FIRST_TOPUP:${kind === 'COUNTER_DUPLICATE' ? 'CLONE_SUSPECTED' : kind}`,
          },
        ]);
        // Rejeu de la même clé : même refus, aucune seconde trace ni écriture.
        const replay = await c.topup(sent, { key });
        expect({ status: replay.status, code: replay.body.code }).toEqual({ status: 422, code });
        expect(await state(m)).toEqual(after);
        expect(await traces(m)).toEqual([{ kind }]);
      },
    );
  });

  it('trace non confirmée par la base : tout est annulé, le bracelet reste neuf', async () => {
    const m = await issued(c.batches.plain);
    const before = await state(m);
    const device = { deviceId: c.device.deviceId, operatorId: c.w.ops.a } as DeviceContext;
    await expect(
      c.app
        .get(TenantTx)
        .run(c.w.ops.a, (client) =>
          c.app
            .get(ActivationService)
            .traceSuspectRead(
              client,
              device,
              c.w.cashierA.userId,
              m.id,
              parseTap(tapBody(m, c.next())),
              'CLONE_SUSPECTED',
            ),
        ),
    ).rejects.toBeInstanceOf(TraceNotConfirmed);
    expect(await state(m)).toEqual(before);
  });

  it('identité retirée présentée à la recharge : anomalie validée, rien d’autre', async () => {
    const m = await issued(c.batches.plain);
    const old = { ...m, tokenHash: randomBytes(32) };
    await rows(
      `INSERT INTO media_identity_history (operator_id, media_id, token_hash, retired_at)
       VALUES ($1, $2, $3, clock_timestamp())`,
      [c.w.ops.a, m.id, old.tokenHash],
    );
    const before = await state(m);
    const res = await c.topup(c.topupBody(old, 5000));
    expect({ status: res.status, code: res.body.code }).toEqual({
      status: 422,
      code: 'MEDIA_CLONE_SUSPECTED',
    });
    expect(await state(m)).toEqual(before);
    expect(await traces(m)).toEqual([{ kind: 'RETIRED_IDENTITY' }]);
  });

  it('autorité à la passerelle et caution sur solde : rien d’écrit, même clé rejouée', async () => {
    const authority = (who: string) =>
      rows('UPDATE ledger SET debit_authority = $2 WHERE id = $1', [c.w.ids.ledgerA, who]);
    const m = await issued(c.batches.fromBalance);
    const body = c.topupBody(m, 5000);
    const key = c.seqKey(c.device);
    const before = await state(m);
    await authority('EDGE');
    try {
      for (let i = 0; i < 2; i += 1) {
        const res = await c.topup(body, { key });
        expect(res.body.code).toBe('DEBIT_AUTHORITY_EDGE');
        expect(await state(m)).toEqual(before);
      }
    } finally {
      await authority('CENTRAL');
    }
  });

  // ADR-441 : sous le minimum, rien n'est écrit (avant : activé, crédité, caution DUE).
  it('montant inférieur à la caution : refusé, ni activation ni crédit', async () => {
    const m = await issued(c.batches.fromBalance);
    await refusedUntouched(m, 422, 'TOPUP_BELOW_MINIMUM', c.topupBody(m, 1000));
  });

  it('bracelet d’un lot d’un autre événement : MEDIA_WRONG_EVENT, rien d’écrit', async () => {
    const eventId = randomUUID();
    await rows(
      `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                          funds_holder)
       SELECT $1, operator_id, organizer_id, 'Autre événement', currency, timezone, jurisdiction_id,
              funds_holder FROM event WHERE id = $2`,
      [eventId, c.w.ids.eventA],
    );
    const batch = await withOwner((db) =>
      createBatch(db, {
        operatorId: c.w.ops.a,
        organizerId: c.w.ids.organizerA,
        eventId,
        status: 'ACTIVE',
      }),
    );
    await refusedUntouched(await issued(batch), 422, 'MEDIA_WRONG_EVENT');
  });

  it('lot hors service : refus, rien d’écrit', async () => {
    const batch = await withOwner((db) =>
      createBatch(db, {
        operatorId: c.w.ops.a,
        organizerId: c.w.ids.organizerA,
        eventId: c.w.ids.eventA,
        status: 'DELIVERED',
      }),
    );
    await refusedUntouched(await issued(batch), 422, 'MEDIA_BATCH_INACTIVE');
  });

  it('compte obligatoire pour l’événement : aucun portefeuille anonyme, rien d’écrit', async () => {
    const identity = (mode: string) =>
      rows('UPDATE event SET identity_mode = $2 WHERE id = $1', [c.w.ids.eventA, mode]);
    const m = await issued(c.batches.plain);
    await identity('ACCOUNT_REQUIRED');
    try {
      await refusedUntouched(m, 422, 'ACCOUNT_REQUIRED');
    } finally {
      await identity('ANONYMOUS_ALLOWED');
    }
  });

  it.each([
    [{ maxBalance: 2000, monthly: null }, 'WALLET_LIMIT_EXCEEDED'],
    [{ maxBalance: null, monthly: 2000 }, 'MONTHLY_TOPUP_LIMIT_EXCEEDED'],
  ])('plafond dépassé (%j) : ni recharge ni activation', async (caps, code) => {
    const m = await issued(c.batches.plain);
    const restore = await c.setCaps(caps);
    try {
      await refusedUntouched(m, 422, code);
      const under = await c.topup(c.topupBody(m, 1000));
      expect(under.body).toMatchObject({ media_activated: true, amount: 1000 });
    } finally {
      await restore();
    }
  });

  it.each([
    [
      'à la caution, après le rattachement',
      () => jest.spyOn(DepositService.prototype, 'take').mockRejectedValueOnce(new Error('panne')),
    ],
    [
      'à l’écriture de la recharge',
      () => {
        const engine = c.app.get(LedgerEngineService);
        const original = engine.execute.bind(engine);
        jest.spyOn(engine, 'execute').mockImplementation(async (client, command) => {
          if (command.type === 'TOPUP_CASH') throw new Error('panne');
          return original(client, command);
        });
      },
    ],
    [
      'au registre du terminal, après l’écriture',
      () =>
        jest.spyOn(DeviceSeqRegistry.prototype, 'accept').mockRejectedValueOnce(new Error('panne')),
    ],
    [
      'à la relecture du bracelet, après l’activation',
      () => {
        const taps = c.app.get(TapService);
        const original = taps.registerEmbedded.bind(taps);
        let calls = 0;
        jest.spyOn(taps, 'registerEmbedded').mockImplementation(async (...args) => {
          calls += 1;
          if (calls === 3) throw new Error('panne');
          return original(...args);
        });
      },
    ],
  ])('panne %s : ni activation ni recharge', async (step, fail) => {
    // La caution n'est prise que pour un lot qui en a une (ADR-441).
    const m = await issued(step.startsWith('à la caution') ? c.batches.fromBalance : promoBatch);
    const before = await state(m);
    const key = c.seqKey(c.device);
    const body = c.topupBody(m, 4000);
    fail();
    const res = await c.topup(body, { key });
    expect(res.status).toBe(500);
    expect(await state(m)).toEqual(before);
    jest.restoreAllMocks();
    const retry = await c.topup(body, { key });
    expect(retry.status).toBe(201);
    expect(retry.body).toMatchObject({ media_activated: true });
    expect(await state(m)).toMatchObject({ assignments: 1 });
  });

  it.each(['plain', 'fromBalance'] as const)(
    'deux recharges simultanées du même bracelet neuf (lot %s) : une seule activation',
    async (kind) => {
      for (let round = 0; round < 8; round += 1) {
        const m = await issued(c.batches[kind]);
        const [a, b] = await Promise.all([
          c.topup(c.topupBody(m, 3000)),
          c.topup(c.topupBody(m, 4000), { device: c.other }),
        ]);
        expect([a.status, b.status]).toEqual([201, 201]);
        expect([a.body.media_activated, b.body.media_activated].sort()).toEqual([false, true]);
        expect(a.body.wallet_id).toBe(b.body.wallet_id);
        const held = kind === 'fromBalance' ? 2000 : 0;
        expect(await state(m)).toMatchObject({
          status: 'ACTIVE',
          assignments: 1,
          deposit_status: kind === 'fromBalance' ? 'HELD' : 'NONE',
          deposit_held: held,
        });
        expect(await walletLines(a.body.wallet_id as string)).toContainEqual({
          purpose: 'WALLET_PAID',
          balance: 7000 - held,
        });
      }
    },
    120_000,
  );

  it('premières recharges simultanées de bracelets différents : aucun interblocage', async () => {
    for (let round = 0; round < 8; round += 1) {
      const [m, n] = [await issued(promoBatch), await issued(promoBatch)];
      const both = await Promise.all([
        c.topup(c.topupBody(m, 1000)),
        c.topup(c.topupBody(n, 1000), { device: c.other }),
      ]);
      expect(both.map((r) => r.status)).toEqual([201, 201]);
      expect(both.map((r) => r.body.media_activated)).toEqual([true, true]);
    }
  }, 120_000);

  // ------------------------------------------------------------ ordre des verrous : aucun 40P01

  const activeOne = async (batch = c.batches.plain) => {
    const m = await c.fresh(batch);
    expect((await c.activate(m)).status).toBe(201);
    return m;
  };
  const race = async (a: () => object | Promise<object>, b: () => object | Promise<object>) => {
    const failed: unknown[] = [];
    for (let round = 0; round < 20; round += 1) {
      const [first, second] = [await a(), await b()];
      const both = await Promise.all([c.topup(first), c.topup(second, { device: c.other })]);
      failed.push(...both.filter((r) => r.status !== 201).map((r) => [r.status, r.body.code]));
    }
    return failed;
  };

  it('témoin : deux recharges « Autre » au même moyen, bracelets actifs', async () => {
    const [m, n] = [await activeOne(), await activeOne()];
    expect(
      await race(
        () => c.otherBody(m, 500),
        () => c.otherBody(n, 500),
      ),
    ).toEqual([]);
  }, 120_000);

  it.each(['plain', 'fromBalance'] as const)(
    'première recharge « Autre » (lot %s) contre une recharge au même moyen : aucun interblocage',
    async (kind) => {
      const n = await activeOne();
      // ADR-441 : la première recharge d'un lot à caution doit la couvrir.
      const first = kind === 'fromBalance' ? 2500 : 500;
      expect(
        await race(
          async () => c.otherBody(await issued(c.batches[kind]), first),
          () => c.otherBody(n, 500),
        ),
      ).toEqual([]);
    },
    120_000,
  );

  it('recharge « Autre » approuvée par un superviseur contre une autre : aucun interblocage', async () => {
    const [m, n] = [await activeOne(), await activeOne()];
    const failed: unknown[] = [];
    for (let round = 0; round < 20; round += 1) {
      const body = c.otherBody(m, 60000, {
        proof: { kind: 'REFERENCE_SUFFIX', reference_suffix: '7K2P' },
      });
      const approval = await c.approve(body);
      const both = await Promise.all([
        c.topup(body, { approval }),
        c.topup(c.otherBody(n, 500), { device: c.other }),
      ]);
      failed.push(...both.filter((r) => r.status !== 201).map((r) => [r.status, r.body.code]));
    }
    expect(failed).toEqual([]);
    // Les lignes retenues sont toutes écrites : une consommation de jeton par achat approuvé.
    expect(
      await rows(
        `SELECT count(*)::int AS n FROM audit_log l JOIN journal_transaction t
            ON l.action = 'CASH_TOPUP' AND l.object_id::text = t.id::text
          JOIN audit_log u ON u.action = 'APPROVAL_TOKEN_USED' AND u.request_id = l.request_id
         WHERE t.media_id = $1`,
        [m.id],
      ),
    ).toEqual([{ n: 20 }]);
  }, 120_000);

  it('bracelet actif à caution due, deux terminaux : aucun interblocage, caution prise une fois', async () => {
    for (let round = 0; round < 10; round += 1) {
      const m = await activeOne(c.batches.fromBalance);
      const both = await Promise.all([
        c.topup(c.topupBody(m, 3000)),
        c.topup(c.topupBody(m, 4000), { device: c.other }),
      ]);
      expect(both.map((r) => [r.status, r.body.code])).toEqual([
        [201, undefined],
        [201, undefined],
      ]);
      expect(await state(m)).toMatchObject({ deposit_status: 'HELD', deposit_held: 2000 });
    }
  }, 120_000);

  it('caution due : le bracelet est verrouillé avant les soldes, comme par une recharge', async () => {
    const m = await activeOne(c.batches.fromBalance);
    jest.spyOn(DeskTopupService.prototype, 'afterCredit').mockResolvedValue();
    expect((await c.topup(c.topupBody(m, 3000))).status).toBe(201);
    await withOwner(async (holder) => {
      await holder.query('BEGIN');
      await holder.query('SELECT 1 FROM media WHERE id = $1 FOR UPDATE', [m.id]);
      const taken = c.app.get(DepositService).takeDueDeposit(c.w.ops.a, m.id, {
        actorId: c.w.cashierA.userId,
        actorRole: 'CASHIER',
        origin: 'test',
        requestId: null,
      });
      try {
        const waiting = async () =>
          (
            await rows<{ n: number }>(
              `SELECT count(*)::int AS n FROM pg_stat_activity
                WHERE datname = current_database() AND wait_event_type = 'Lock'`,
            )
          )[0]!.n;
        for (let i = 0; i < 100 && (await waiting()) === 0; i += 1)
          await new Promise((done) => setTimeout(done, 50));
        expect(await waiting()).toBe(1);
        // La prise de caution attend le bracelet : elle ne tient encore aucun solde.
        await expect(
          holder.query(
            `SELECT 1 FROM account_balance ab JOIN account a ON a.id = ab.account_id
                JOIN media m ON m.wallet_id = a.wallet_id WHERE m.id = $1
                 FOR UPDATE OF ab NOWAIT`,
            [m.id],
          ),
        ).resolves.toBeDefined();
      } finally {
        await holder.query('ROLLBACK');
        await taken;
      }
    });
    expect(await state(m)).toMatchObject({ deposit_status: 'HELD', deposit_held: 2000 });
  }, 60_000);
});
