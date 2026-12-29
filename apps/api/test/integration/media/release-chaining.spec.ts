// Intégration : guichet de retour enchaîné (ADR-302, ADR-307 ; FR-003, FR-004, FR-016, FR-017 ; SPECIFICATION §7.9 ;
// contrat `releaseMedia`). Chaque appel exécute dans UNE transaction, dans cet ordre : caution rendue (`refund_deposit_by`,
// seule somme qui sort de la caisse), crédits offerts expirés, solde payé versé en casse (clé `breakage:…`), puis
// `release_media` à solde nul. Tout ou rien. Les cas de casse (SC-002, idempotence, comptes) sont dans
// release-breakage.spec.ts.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { actHash } from '../../../src/approval/onsite/act-hash';
import { LedgerEngineService } from '../../../src/ledger/ledger-engine.service';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { createTestDevice, type TestDevice } from '../../support/fake-device';
import type { TestPerson } from '../../support/fake-idp';
import { issueApproval } from '../../support/terminal-realm-tokens';
import {
  createBatch,
  createMediaWorld,
  creditWallet,
  goLive,
  ledgerIsSound,
  openCashSession,
  ownerRows as rows,
  seedPersonalizedMedia,
  tapBody,
  type MediaWorld,
  type SeededMedia,
} from '../../support/media-fixtures';
import { fundWallet } from '../../support/conforming-ledger';

const CASH = { method: 'CASH' };

// Mission RS (WP13) : le guichet confirme la casse (`confirmed_breakage`, ADR-412) ; les appels qui laissent un solde
// payé le portent désormais (la SPEC prime sur l'ancien contrat, ADR-411). Les refus propres à la casse sont dans
// `release-confirmed-breakage.spec.ts`.
describe('guichet de retour enchaîné', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let device: TestDevice;
  let noSession: TestDevice;
  let session: { sessionId: string; accountId: string; code: string };
  let otherSession: { sessionId: string; accountId: string; code: string };
  let supervisorEvent: TestPerson;
  const batches = {} as Record<'plain' | 'separate' | 'fromBalance' | 'promo' | 'big', string>;
  let counter = 0;
  const next = () => (counter += 1);
  const pathOf = (m: SeededMedia) => `/v1/media/${m.id}/release`;
  const post = async (
    m: SeededMedia,
    body: object,
    options: {
      key?: string;
      person?: TestPerson | null;
      device?: TestDevice;
      token?: string;
      language?: string;
    } = {},
  ) => {
    const dev = options.device ?? device;
    const person = options.person === undefined ? w.cashierA : options.person;
    // Jeton obtenu AVANT de créer la requête : supertest démarre le serveur à la création et le ferme à la fin de
    // chaque requête ; une attente entre les deux laisse un appel simultané fermer le serveur commun (`address` nul).
    const staffToken = person ? await w.idp.staffToken(person, dev.deviceId) : null;
    let req = request(app.getHttpServer())
      .post(pathOf(m))
      .set(dev.headers)
      .set('Idempotency-Key', options.key ?? randomUUID());
    if (staffToken) req = req.set('X-Staff-Authorization', `Bearer ${staffToken}`);
    if (options.token) req = req.set('X-Approval-Token', options.token);
    if (options.language) req = req.set('Accept-Language', options.language);
    return req.send(body);
  };
  /** Jeton du royaume des terminaux émis sur `device`, avec sa liaison en base (opération `act`, corps `body`). */
  const approval = (who: TestPerson, m: SeededMedia, body: object, act = 'releaseMedia') =>
    withOwner((db) =>
      issueApproval(w.idp.terminal, db, {
        approver: who,
        operatorId: w.ops.a,
        deviceId: device.deviceId,
        act,
        actHash: actHash('POST', pathOf(m), body),
      }),
    );
  const fresh = (batchId: string) =>
    withOwner(
      async (db) =>
        (
          await seedPersonalizedMedia(db, {
            operatorId: w.ops.a,
            batchId,
            kmsKeyRef: w.keyRef.a,
            count: 1,
          })
        )[0]!,
    );
  /** Bracelet activé (caution payée à part en espèces si le lot en a une) avec `paid` crédités. */
  const prepare = async (batch: string, paid: number) => {
    const m = await fresh(batch);
    const res = await request(app.getHttpServer())
      .post('/v1/media/activations')
      .set(device.headers)
      .set('Idempotency-Key', randomUUID())
      .set('X-Staff-Authorization', `Bearer ${await w.idp.staffToken(w.cashierA, device.deviceId)}`)
      .send({
        tap: tapBody(m, next()),
        channel: 'DESK',
        occurred_at: new Date().toISOString(),
        ...(batch === batches.separate || batch === batches.big ? { deposit_payment: CASH } : {}),
      });
    expect(res.status).toBe(201);
    const walletId = res.body.wallet.wallet_id as string;
    if (paid > 0)
      await withOwner((db) =>
        creditWallet(db, { operatorId: w.ops.a, ledgerId: w.ids.ledgerA, walletId, amount: paid }),
      );
    return { m, walletId };
  };
  const status = (m: SeededMedia) =>
    rows<{ status: string }>('SELECT status FROM media WHERE id = $1', [m.id]).then(
      (r) => r[0]!.status,
    );
  const deposit = (m: SeededMedia) =>
    rows<{ deposit_status: string }>('SELECT deposit_status FROM media WHERE id = $1', [m.id]).then(
      (r) => r[0]!.deposit_status,
    );
  /** Écritures du grand livre rattachées au bracelet, dans l'ordre d'écriture. */
  const txs = (m: SeededMedia) =>
    rows<{ type: string; idempotency_key: string; id: string; approved_by: string | null }>(
      `SELECT id, type, idempotency_key, approved_by FROM journal_transaction
        WHERE media_id = $1 OR idempotency_key LIKE '%' || $1::text || '%' ORDER BY recorded_at, id`,
      [m.id],
    );
  const txCount = (m: SeededMedia) => txs(m).then((r) => r.length);
  const deskBalance = () =>
    rows<{ b: string }>(
      `SELECT coalesce(sum(p.amount), 0)::text AS b FROM posting p WHERE p.account_id = $1`,
      [session.accountId],
    ).then((r) => Number(r[0]!.b));
  const sessionTxCount = () =>
    rows<{ n: number }>(
      'SELECT count(*)::int AS n FROM cash_session_tx WHERE cash_session_id = $1',
      [session.sessionId],
    ).then((r) => r[0]!.n);
  const sound = async () =>
    expect(await ledgerIsSound(w.ids.ledgerA)).toEqual({ unbalanced: 0, drift: 0 });
  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      // Contrat du prestataire et de l'organisateur : la configuration du moteur l'exige pour la casse.
      const contract = await db.query<{ id: string }>(
        `INSERT INTO contract (operator_id, kind, counterparty_id, valid_from, offline_loss_bearer,
                               cash_diff_bearer, breakage_organizer_bps)
         VALUES ($1, 'OPERATOR_ORGANIZER', $2, '2026-01-01', 'ORGANIZER', 'ORGANIZER', 10000) RETURNING id`,
        [w.ops.a, w.ids.organizerA],
      );
      await db.query('UPDATE event SET contract_id = $2 WHERE id = $1', [
        w.ids.eventA,
        contract.rows[0]!.id,
      ]);
      await goLive(db, w.ops.a, w.ids.eventA, w.operatorAdminA.userId);
      device = await createTestDevice(db, {
        operatorId: w.ops.a,
        eventId: w.ids.eventA,
        kind: 'TOPUP',
      });
      const other = await createTestDevice(db, {
        operatorId: w.ops.a,
        eventId: w.ids.eventA,
        kind: 'TOPUP',
      });
      noSession = await createTestDevice(db, {
        operatorId: w.ops.a,
        eventId: w.ids.eventA,
        kind: 'TOPUP',
      });
      session = await openCashSession(db, {
        operatorId: w.ops.a,
        deviceId: device.deviceId,
        userId: w.cashierA.userId,
      });
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
      otherSession = await openCashSession(db, {
        operatorId: w.ops.a,
        deviceId: other.deviceId,
        userId: w.cashierA.userId,
      });
      const base = {
        operatorId: w.ops.a,
        organizerId: w.ids.organizerA,
        eventId: w.ids.eventA,
        status: 'ACTIVE' as const,
      };
      batches.plain = await createBatch(db, base);
      batches.separate = await createBatch(db, {
        ...base,
        depositAmount: 1000,
        depositMode: 'SEPARATE',
        preloadPromoAmount: 300,
      });
      batches.fromBalance = await createBatch(db, {
        ...base,
        depositAmount: 500,
        depositMode: 'FROM_BALANCE',
      });
      batches.promo = await createBatch(db, { ...base, preloadPromoAmount: 200 });
      batches.big = await createBatch(db, {
        ...base,
        depositAmount: 6000,
        depositMode: 'SEPARATE',
      });
      await db.query('UPDATE event SET deposit_cash_return_single_max = 10000 WHERE id = $1', [
        w.ids.eventA,
      ]);
      supervisorEvent = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: w.ids.eventA }],
      });
    });
    app = await createTestApp({ identity: w.idp });
    // Fonds de caisse : la caisse de la session ne rend que ce qu'elle détient (compte sans découvert). Une recharge
    // en espèces d'un bracelet à part l'alimente.
    const float = await prepare(batches.plain, 0);
    await withOwner(async (db) => {
      const paid = await db.query<{ id: string }>(
        `SELECT id FROM account WHERE wallet_id = $1 AND purpose = 'WALLET_PAID'`,
        [float.walletId],
      );
      await fundWallet(db, w.ids.ledgerA, paid.rows[0]!.id, 500_000, {
        moneyAccountCode: session.code,
        type: 'TOPUP_CASH',
        source: 'ONLINE',
        idempotencyKey: `test-desk-float:${randomUUID()}`,
      });
    });
  });

  afterAll(async () => {
    await app.close();
  });

  /** Lignes de la casse écrite pour ce bracelet : par fonction de compte, somme signée. */
  const breakageLines = (txId: string) =>
    rows<{ purpose: string; amount: string }>(
      `SELECT a.purpose, sum(p.amount)::text AS amount FROM posting p JOIN account a ON a.id = p.account_id
        WHERE p.transaction_id = $1 GROUP BY a.purpose ORDER BY a.purpose`,
      [txId],
    ).then((r) => Object.fromEntries(r.map((x) => [x.purpose, Number(x.amount)])));

  it('ordre du guichet : caution rendue, crédits offerts expirés, solde en casse, restitution ; la caisse ne sort que la caution', async () => {
    const { m, walletId } = await prepare(batches.separate, 2500);
    const sessionBefore = await sessionTxCount();
    const deskBefore = await deskBalance();
    const key = randomUUID();
    const body = {
      tap: tapBody(m, next()),
      refund_deposit_by: CASH,
      cash_session_id: session.sessionId,
      confirmed_breakage: 2500,
    };
    const res = await post(m, body, { key });
    expect(res.status).toBe(200);
    // Aucun champ `balance_refund_transaction_id` : plus de remboursement du solde (ADR-302).
    expect(res.body).toEqual({
      media_id: m.id,
      media_status: 'RELEASED',
      deposit_refund_transaction_id: expect.any(String),
      promo_expiry_transaction_id: expect.any(String),
      cash_to_hand_back: 1000,
      cash_session_id: session.sessionId,
    });
    expect(await status(m)).toBe('RELEASED');
    expect(await deposit(m)).toBe('REFUNDED');
    const written = (await txs(m)).filter((t) =>
      ['DEPOSIT_REFUNDED', 'PROMO_EXPIRY', 'BREAKAGE', 'WALLET_REFUND'].includes(t.type),
    );
    expect(written.map((t) => t.type)).toEqual(['DEPOSIT_REFUNDED', 'PROMO_EXPIRY', 'BREAKAGE']);
    expect(written.slice(0, 2).map((t) => t.id)).toEqual([
      res.body.deposit_refund_transaction_id,
      res.body.promo_expiry_transaction_id,
    ]);
    expect(written[2]!.idempotency_key).toBe(`breakage:${walletId}:1`);
    expect(await rows('SELECT wallet_spendable($1)::int AS s', [walletId])).toEqual([{ s: 0 }]);
    // Casse : le portefeuille est débité des 2 500 payés, rien n'est crédité ailleurs qu'aux comptes de casse.
    const lines = await breakageLines(written[2]!.id);
    expect(lines.WALLET_PAID).toBe(2500);
    expect(Object.values(lines).reduce((sum, v) => sum + v, 0)).toBe(0);
    expect(Object.keys(lines)).not.toContain('BANK');
    // Caisse : une seule écriture rattachée à la session (la caution), 1 000 sortis.
    expect(await sessionTxCount()).toBe(sessionBefore + 1);
    expect(Math.abs((await deskBalance()) - deskBefore)).toBe(1000);
    expect(
      await rows(
        `SELECT after->>'cash_to_hand_back' AS c, after->>'breakage_transaction_ids' AS b FROM audit_log WHERE object_id = $1 AND action = 'MEDIA_RELEASED'`,
        [m.id],
      ),
    ).toEqual([{ c: '1000', b: JSON.stringify([written[2]!.id]) }]);

    // FR-017 : rejeu par la même clé, même réponse, aucune écriture ; autre clé, déjà rendu, aucune écriture.
    const count = await txCount(m);
    const replay = await post(m, body, { key });
    expect(replay.headers['idempotency-replayed']).toBe('true');
    expect(replay.body).toEqual(res.body);
    const again = await post(m, {});
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({ media_status: 'RELEASED', cash_to_hand_back: 0 });
    expect(await txCount(m)).toBe(count);
    await sound();
  });

  it('caution FROM_BALANCE (mode C) : jamais rendue, 409 DEPOSIT_NOT_REFUNDABLE, rien d’écrit (ADR-412, ADR-411)', async () => {
    // Réécrit : l'attente d'origine (caution recréditée au portefeuille puis passée en casse) contredit la SPEC §7.9.
    const { m } = await prepare(batches.fromBalance, 2000);
    // ADR-441 : hors recharge, la route ne prend qu'une caution déjà DUE (ancienne règle).
    await rows(`UPDATE media SET deposit_status = 'DUE' WHERE id = $1`, [m.id]);
    const taken = await request(app.getHttpServer())
      .post(`/v1/media/${m.id}/deposit`)
      .set(device.headers)
      .set('Idempotency-Key', randomUUID())
      .set('X-Staff-Authorization', `Bearer ${await w.idp.staffToken(w.cashierA, device.deviceId)}`)
      .send({ tap: tapBody(m, next()) });
    expect(taken.status).toBe(200);
    expect(taken.body.status).toBe('HELD');
    const spendable = await rows<{ s: number }>(
      `SELECT wallet_spendable(wallet_id)::int AS s FROM media WHERE id = $1`,
      [m.id],
    );
    expect(spendable[0]!.s).toBe(1500);
    const before = await txCount(m);
    // Avec ou sans casse confirmée, le refus du rendu vient d'abord : rien n'est écrit.
    for (const confirmed of [{}, { confirmed_breakage: 1500 }, { confirmed_breakage: 2000 }]) {
      const res = await post(m, { tap: tapBody(m, next()), refund_deposit_by: CASH, ...confirmed });
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('DEPOSIT_NOT_REFUNDABLE');
    }
    // ADR-415 : sans demande de rendu non plus, la restitution reste refusée (plus de DEPOSIT_OUTSTANDING).
    for (const noRefund of [{}, { confirmed_breakage: 1500 }, { confirmed_breakage: 2000 }]) {
      const res = await post(m, { tap: tapBody(m, next()), ...noRefund });
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('DEPOSIT_NOT_REFUNDABLE');
    }
    expect(await deposit(m)).toBe('HELD');
    expect(await status(m)).toBe('ACTIVE');
    expect(await txCount(m)).toBe(before);
    expect(
      await rows<{ s: number }>(
        `SELECT wallet_spendable(wallet_id)::int AS s FROM media WHERE id = $1`,
        [m.id],
      ),
    ).toEqual([{ s: 1500 }]);
    await sound();
  });

  it('étapes sans objet : ni promo, ni caution, ni solde (aucune écriture de montant nul, aucune casse) ; solde nul accepté', async () => {
    const { m } = await prepare(batches.plain, 1200);
    const res = await post(m, { tap: tapBody(m, next()), confirmed_breakage: 1200 });
    expect(res.status).toBe(200);
    // Sans caution à rendre, la caisse n'est pas en jeu : pas de `cash_session_id` dans la réponse.
    expect(res.body).toEqual({
      media_id: m.id,
      media_status: 'RELEASED',
      deposit_refund_transaction_id: null,
      promo_expiry_transaction_id: null,
      cash_to_hand_back: 0,
    });
    expect((await txs(m)).map((t) => t.type)).toEqual(['BREAKAGE']);

    const empty = await prepare(batches.plain, 0);
    const none = await post(empty.m, {});
    expect(none.status).toBe(200);
    expect(none.body).toMatchObject({
      media_status: 'RELEASED',
      deposit_refund_transaction_id: null,
      promo_expiry_transaction_id: null,
      cash_to_hand_back: 0,
    });
    expect(await txCount(empty.m)).toBe(0);

    // Crédits offerts seuls (lot avec préchargement) : expirés, aucune casse (solde payé nul).
    const promo = await prepare(batches.promo, 0);
    const expired = await post(promo.m, {});
    expect(expired.status).toBe(200);
    expect(expired.body).toMatchObject({
      promo_expiry_transaction_id: expect.any(String),
      cash_to_hand_back: 0,
    });
    expect((await txs(promo.m)).map((t) => t.type).filter((t) => t !== 'PROMO_CREDIT')).toEqual([
      'PROMO_EXPIRY',
    ]);
    await sound();
  });

  it('la session de caisse n’est exigée que pour la caution : un bracelet sans caution se restitue sur un terminal sans caisse ouverte', async () => {
    const { m } = await prepare(batches.plain, 900);
    const res = await post(m, { confirmed_breakage: 900 }, { device: noSession });
    expect(res.status).toBe(200);
    expect(res.body.cash_session_id).toBeUndefined();
    expect((await txs(m)).map((t) => t.type)).toEqual(['BREAKAGE']);
  });

  describe('FR-016 : seconde personne au-delà du maximum de l’événement, sur la caution seule', () => {
    const setMax = (amount: number) =>
      rows(`UPDATE event SET deposit_cash_return_single_max = $2 WHERE id = $1`, [
        w.ids.eventA,
        amount,
      ]);

    it('sans jeton : 403 APPROVAL_REQUIRED, rien d’écrit ; jetons invalides : 403 APPROVAL_INVALID ; jeton valide : valideur sur la caution seule', async () => {
      await setMax(5000);
      try {
        const { m } = await prepare(batches.big, 12000);
        const body = { refund_deposit_by: CASH, confirmed_breakage: 12000 };
        const before = await txCount(m);
        const none = await post(m, body);
        expect(none.status).toBe(403);
        expect(none.body.code).toBe('APPROVAL_REQUIRED');
        expect(await txCount(m)).toBe(before);
        expect(await deposit(m)).toBe('HELD');
        expect(await status(m)).toBe('ACTIVE');

        for (const token of [
          await approval(w.cashierA, m, body), // l'appelant lui-même
          await approval(supervisorEvent, m, body, 'refundDeposit'), // autre action
          await approval(w.organizerAdminA, m, body), // sans le rôle
          await approval(supervisorEvent, m, { refund_deposit_by: { method: 'CASH', x: 1 } }), // autre corps
          await approval(supervisorEvent, m, { ...body, cash_session_id: session.sessionId }), // autre corps
        ]) {
          const res = await post(m, body, { token });
          expect(res.status).toBe(403);
          expect(res.body.code).toBe('APPROVAL_INVALID');
        }
        expect(await txCount(m)).toBe(before);
        expect(await deposit(m)).toBe('HELD');

        const token = await approval(supervisorEvent, m, body);
        const ok = await post(m, body, { token });
        expect(ok.status).toBe(200);
        // La caution seule sort de la caisse ; les 12 000 payés passent en casse, sans jeton ni valideur.
        expect(ok.body.cash_to_hand_back).toBe(6000);
        const written = await txs(m);
        expect(written.find((t) => t.type === 'DEPOSIT_REFUNDED')!.approved_by).toBe(
          supervisorEvent.userId,
        );
        expect(written.find((t) => t.type === 'BREAKAGE')!.approved_by).toBeNull();
        // Même jeton, autre clé d'idempotence : le bracelet est déjà rendu, rien n'est écrit.
        const count = written.length;
        const reused = await post(m, body, { token });
        expect(reused.body).toMatchObject({ media_status: 'RELEASED', cash_to_hand_back: 0 });
        expect(await txCount(m)).toBe(count);
        await sound();
      } finally {
        await setMax(10000);
      }
    });

    it('au seuil exact : sans jeton ; le solde n’entre pas dans le seuil, même très au-dessus du maximum', async () => {
      await setMax(6000);
      try {
        const exact = await prepare(batches.big, 50000);
        const res = await post(exact.m, {
          refund_deposit_by: CASH,
          confirmed_breakage: 50000,
        });
        expect(res.status).toBe(200);
        expect(res.body.cash_to_hand_back).toBe(6000);
        const written = await txs(exact.m);
        expect(written.find((t) => t.type === 'DEPOSIT_REFUNDED')!.approved_by).toBeNull();
        expect(written.find((t) => t.type === 'BREAKAGE')).toBeDefined();
        // Un franc de moins au maximum : la même caution exige désormais un jeton.
        await setMax(5999);
        const over = await prepare(batches.big, 0);
        expect((await post(over.m, { refund_deposit_by: CASH })).status).toBe(403);
        expect(await deposit(over.m)).toBe('HELD');
      } finally {
        await setMax(10000);
      }
    });

    it('un jeton présenté mais inutile n’est pas consommé : valideur nul sur la caution sous le seuil', async () => {
      const small = await prepare(batches.separate, 800);
      const body = { refund_deposit_by: CASH, confirmed_breakage: 800 };
      const token = await approval(supervisorEvent, small.m, body);
      const ok = await post(small.m, body, { token });
      expect(ok.status).toBe(200);
      const written = await txs(small.m);
      expect(written.find((t) => t.type === 'DEPOSIT_REFUNDED')!.approved_by).toBeNull();
      // Jeton resté valide : une répétition identique ne lève pas « APPROVAL_INVALID » de réutilisation.
      expect((await post(small.m, body, { token })).status).toBe(200);
    });
  });

  describe('FR-017 : un refus à chaque étape annule tout', () => {
    it('caution détenue sans refund_deposit_by : 409 DEPOSIT_OUTSTANDING avant toute écriture, même avec un solde', async () => {
      const { m } = await prepare(batches.separate, 1500);
      const before = await txCount(m);
      const res = await post(m, { tap: tapBody(m, next()) });
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({
        code: 'DEPOSIT_OUTSTANDING',
        rule: 'release.deposit_held',
        deposit_held: 1000,
      });
      expect(await deposit(m)).toBe('HELD');
      expect(await status(m)).toBe('ACTIVE');
      expect(await txCount(m)).toBe(before);
    });

    it('caisse du terminal fermée, session citée différente : 409, rien d’écrit', async () => {
      const { m } = await prepare(batches.separate, 1500);
      const before = await txCount(m);
      const closed = await post(m, { refund_deposit_by: CASH }, { device: noSession });
      expect(closed.status).toBe(409);
      expect(closed.body.code).toBe('CONFLICT_STATE');
      const other = await post(m, {
        refund_deposit_by: CASH,
        cash_session_id: otherSession.sessionId,
      });
      expect(other.status).toBe(409);
      expect(other.body.rule).toBe('cash.session_mismatch');
      expect(await txCount(m)).toBe(before);
      expect(await deposit(m)).toBe('HELD');
      expect(await status(m)).toBe('ACTIVE');
    });

    it('pendant EDGE : 409 DEBIT_AUTHORITY_EDGE avant toute écriture', async () => {
      const { m } = await prepare(batches.separate, 1500);
      const before = await txCount(m);
      await rows(`UPDATE ledger SET debit_authority = 'EDGE' WHERE id = $1`, [w.ids.ledgerA]);
      try {
        const res = await post(m, { refund_deposit_by: CASH });
        expect(res.status).toBe(409);
        expect(res.body.code).toBe('DEBIT_AUTHORITY_EDGE');
      } finally {
        await rows(`UPDATE ledger SET debit_authority = 'CENTRAL' WHERE id = $1`, [w.ids.ledgerA]);
      }
      expect(await txCount(m)).toBe(before);
      expect(await deposit(m)).toBe('HELD');
    });

    it('bracelet suspendu : ni caution ni solde ne bougent ; autre prestataire : 404', async () => {
      const { m } = await prepare(batches.plain, 900);
      await rows(
        `SELECT set_config('app.operator_id', $1, false), suspend_media($2, 'perdu', $3)`,
        [w.ops.a, m.id, w.cashierA.userId],
      );
      const res = await post(m, {});
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('MEDIA_STATE_INVALID');
      expect(await txCount(m)).toBe(0);
      expect(await status(m)).toBe('SUSPENDED');
      const foreign = await post(m, {}, { person: w.cashierB });
      // E10 (WP08) : session d'un autre prestataire non liée à ce terminal : 401 (plus fort que 404).
      expect(foreign.status).toBe(401);
      expect(JSON.stringify(foreign.body)).not.toContain(m.id);
    });

    it('casse refusée au milieu de la chaîne : tout est annulé, caution et crédits offerts compris', async () => {
      const { m } = await prepare(batches.separate, 1500);
      const before = await txCount(m);
      const original = LedgerEngineService.prototype.execute;
      const spy = jest.spyOn(LedgerEngineService.prototype, 'execute').mockImplementation(function (
        this: LedgerEngineService,
        client,
        command,
        options,
      ) {
        if (command.type === 'BREAKAGE') throw new Error('panne simulée de la casse');
        return original.call(this, client, command, options);
      });
      try {
        const res = await post(m, { refund_deposit_by: CASH, confirmed_breakage: 1500 });
        expect(res.status).toBe(500);
      } finally {
        spy.mockRestore();
      }
      expect(await deposit(m)).toBe('HELD');
      expect(await status(m)).toBe('ACTIVE');
      expect(await txCount(m)).toBe(before);
      await sound();
    });

    it('solde d’une autre devise (autre grand livre) : release.balance, tout est annulé (caution HELD, aucune écriture)', async () => {
      const { m } = await prepare(batches.separate, 1500);
      await withOwner(async (db) => {
        const eventB = randomUUID();
        await db.query(
          `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder)
           SELECT $1, operator_id, organizer_id, 'Événement EUR', 'EUR', timezone, jurisdiction_id, funds_holder FROM event WHERE id = $2`,
          [eventB, w.ids.eventA],
        );
        await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
        const ledger = (
          await db.query<{ ledger: string }>('SELECT open_event_ledger($1) AS ledger', [eventB])
        ).rows[0]!.ledger;
        const walletId = randomUUID();
        await db.query(
          'INSERT INTO wallet (id, operator_id, ledger_id, status) VALUES ($1, $2, $3, $4)',
          [walletId, w.ops.a, ledger, 'ACTIVE'],
        );
        for (const [suffix, purpose] of [
          ['P', 'WALLET_PAID'],
          ['X', 'WALLET_PROMO'],
        ] as const)
          await db.query(
            `INSERT INTO account (operator_id, ledger_id, code, family, purpose, wallet_id, normal_side)
             VALUES ($1, $2, $3, 'CLAIM', $4, $5, 'C')`,
            [w.ops.a, ledger, `L-WAL-${walletId}-${suffix}`, purpose, walletId],
          );
        await creditWallet(db, { operatorId: w.ops.a, ledgerId: ledger, walletId, amount: 700 });
        await db.query(
          `INSERT INTO media_assignment (operator_id, media_id, wallet_id, currency, token_hash)
           SELECT $1, id, $2, 'EUR', token_hash FROM media WHERE id = $3`,
          [w.ops.a, walletId, m.id],
        );
      });
      const before = await txCount(m);
      const res = await post(m, { refund_deposit_by: CASH, confirmed_breakage: 1500 });
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({ code: 'BALANCE_OUTSTANDING', rule: 'release.balance' });
      expect(await deposit(m)).toBe('HELD');
      expect(await status(m)).toBe('ACTIVE');
      expect(await txCount(m)).toBe(before);
    });

    it('lecture d’un autre bracelet : refusée ; moyen autre que CASH : 400 ; rien d’écrit', async () => {
      const { m } = await prepare(batches.plain, 900);
      const other = await prepare(batches.plain, 0);
      const wrong = await post(m, { tap: tapBody(other.m, next()) });
      expect(wrong.status).toBe(422);
      expect(wrong.body.rule).toBe('return.wrong_media');
      const wave = await post(m, { refund_deposit_by: { method: 'WAVE' } });
      expect(wave.status).toBe(400);
      expect(await txCount(m)).toBe(0);
    });

    it('settle_balance (retiré) : champ ignoré comme tout champ inconnu, le solde passe en casse, rien ne sort', async () => {
      const { m } = await prepare(batches.plain, 700);
      const res = await post(m, { settle_balance: CASH, confirmed_breakage: 700 });
      expect(res.status).toBe(200);
      expect(res.body.cash_to_hand_back).toBe(0);
      expect((await txs(m)).map((t) => t.type)).toEqual(['BREAKAGE']);
    });

    it('refund_deposit_by avec un solde : la caution est rendue, le solde passe en casse (plus de refus BALANCE_OUTSTANDING)', async () => {
      const withBalance = await prepare(batches.big, 1500);
      const ok = await post(withBalance.m, { refund_deposit_by: CASH, confirmed_breakage: 1500 });
      expect(ok.status).toBe(200);
      expect(ok.body).toMatchObject({
        deposit_refund_transaction_id: expect.any(String),
        cash_to_hand_back: 6000,
      });
      expect(await deposit(withBalance.m)).toBe('REFUNDED');
      expect((await txs(withBalance.m)).map((t) => t.type)).toEqual([
        'DEPOSIT_TAKEN',
        'DEPOSIT_REFUNDED',
        'BREAKAGE',
      ]);
    });

    it('appels simultanés (même clé, puis clés différentes) : une seule série d’écritures', async () => {
      const { m } = await prepare(batches.separate, 2000);
      const key = randomUUID();
      const body = { refund_deposit_by: CASH, confirmed_breakage: 2000 };
      const same = await Promise.all(Array.from({ length: 5 }, () => post(m, body, { key })));
      for (const res of same) expect([200, 409]).toContain(res.status);
      expect(same.filter((r) => r.status === 200).length).toBeGreaterThan(0);
      const other = await Promise.all(Array.from({ length: 5 }, () => post(m, body)));
      for (const res of other) expect(res.status).toBe(200);
      const written = await txs(m);
      expect(written.filter((t) => t.type === 'BREAKAGE')).toHaveLength(1);
      expect(written.filter((t) => t.idempotency_key.startsWith('breakage:'))).toHaveLength(1);
      expect(written.filter((t) => t.type === 'DEPOSIT_REFUNDED')).toHaveLength(1);
      await sound();
    });
  });
});
