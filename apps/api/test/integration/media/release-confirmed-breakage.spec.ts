// Intégration : casse confirmée par le serveur à la restitution (mission RS, WP13 ; FR-203, SC-003 ; ADR-412, ADR-411 ;
// SPEC §7.9 ; OP-N225 levé). Le serveur compare `confirmed_breakage` au solde payé réel, sous verrou, avant toute écriture.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { createTestDevice, type TestDevice } from '../../support/fake-device';
import {
  createBatch,
  createMediaWorld,
  creditWallet,
  goLive,
  ledgerIsSound,
  openCashDesk,
  openCashSession,
  ownerRows as rows,
  seedPersonalizedMedia,
  tapBody,
  type MediaWorld,
  type SeededMedia,
} from '../../support/media-fixtures';

const CASH = { method: 'CASH' };

describe('casse confirmée par le serveur', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let device: TestDevice;
  let session: { sessionId: string; accountId: string; code: string };
  let plain: string;
  let separate: string;
  let counter = 0;
  const next = () => (counter += 1);
  const post = async (path: string, body: object = {}, key = randomUUID()) =>
    request(app.getHttpServer())
      .post(path)
      .set(device.headers)
      .set('Idempotency-Key', key)
      .set('X-Staff-Authorization', `Bearer ${await w.idp.staffToken(w.cashierA, device.deviceId)}`)
      .send(body);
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
  /** Bracelet activé avec `paid` crédités ; la caution du lot `separate` est payée en espèces. */
  const prepare = async (batch: string, paid: number) => {
    const m = await fresh(batch);
    const res = await post('/v1/media/activations', {
      tap: tapBody(m, next()),
      channel: 'DESK',
      occurred_at: new Date().toISOString(),
      ...(batch === separate ? { deposit_payment: CASH } : {}),
    });
    expect(res.status).toBe(201);
    const walletId = res.body.wallet.wallet_id as string;
    if (paid > 0)
      await withOwner((db) =>
        creditWallet(db, { operatorId: w.ops.a, ledgerId: w.ids.ledgerA, walletId, amount: paid }),
      );
    return { m, walletId };
  };
  const txs = (m: SeededMedia) =>
    rows<{ id: string; type: string; idempotency_key: string }>(
      `SELECT id, type, idempotency_key FROM journal_transaction
        WHERE media_id = $1 OR idempotency_key LIKE '%' || $1::text || '%' ORDER BY recorded_at, id`,
      [m.id],
    );
  const byPurpose = (txId: string) =>
    rows<{ purpose: string; amount: string }>(
      `SELECT a.purpose, sum(p.amount)::text AS amount FROM posting p JOIN account a ON a.id = p.account_id
        WHERE p.transaction_id = $1 GROUP BY a.purpose ORDER BY a.purpose`,
      [txId],
    ).then((r) => Object.fromEntries(r.map((x) => [x.purpose, Number(x.amount)])));
  const sound = async () =>
    expect(await ledgerIsSound(w.ids.ledgerA)).toEqual({ unbalanced: 0, drift: 0 });

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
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
      await openCashDesk(db, {
        operatorId: w.ops.a,
        ledgerId: w.ids.ledgerA,
        organizerId: w.ids.organizerA,
        serial: device.serial,
      });
      session = await openCashSession(db, {
        operatorId: w.ops.a,
        deviceId: device.deviceId,
        userId: w.cashierA.userId,
      });
      const base = {
        operatorId: w.ops.a,
        organizerId: w.ids.organizerA,
        eventId: w.ids.eventA,
        status: 'ACTIVE' as const,
      };
      plain = await createBatch(db, base);
      separate = await createBatch(db, {
        ...base,
        depositAmount: 1000,
        depositMode: 'SEPARATE',
        preloadPromoAmount: 200,
      });
    });
    app = await createTestApp({ identity: w.idp });
  });

  afterAll(async () => {
    await app.close();
  });

  /** Nombre de lignes du grand livre, de l'audit et des restitutions du prestataire : doit rester fixe sur un refus. */
  const footprint = () =>
    rows<{ tx: number; posting: number; audit: number; released: number }>(
      `SELECT (SELECT count(*) FROM journal_transaction WHERE operator_id = $1)::int AS tx,
              (SELECT count(*) FROM posting WHERE operator_id = $1)::int AS posting,
              (SELECT count(*) FROM audit_log WHERE operator_id = $1 AND action = 'MEDIA_RELEASED')::int AS audit,
              (SELECT count(*) FROM media WHERE operator_id = $1 AND status = 'RELEASED')::int AS released`,
      [w.ops.a],
    ).then((r) => r[0]!);
  const refused = async (m: SeededMedia, body: object, status: number, code: string) => {
    const before = await footprint();
    const res = await post(`/v1/media/${m.id}/release`, body);
    expect(res.status).toBe(status);
    expect(res.body.code).toBe(code);
    expect(await footprint()).toEqual(before);
    expect(await rows('SELECT status FROM media WHERE id = $1', [m.id])).toEqual([
      { status: 'ACTIVE' },
    ]);
    return res;
  };

  it('casse confirmée égale au solde payé : 200, BREAKAGE écrit pour ce montant', async () => {
    const { m, walletId } = await prepare(plain, 3000);
    const res = await post(`/v1/media/${m.id}/release`, {
      tap: tapBody(m, next()),
      confirmed_breakage: 3000,
    });
    expect(res.status).toBe(200);
    expect(res.body.media_status).toBe('RELEASED');
    const written = await txs(m);
    expect(written.map((t) => t.type)).toEqual(['BREAKAGE']);
    expect((await byPurpose(written[0]!.id)).WALLET_PAID).toBe(3000);
    expect(await rows('SELECT wallet_spendable($1)::int AS s', [walletId])).toEqual([{ s: 0 }]);
    await sound();
  });

  it('solde payé 2 500, casse confirmée 3 000 : 409 BREAKAGE_MISMATCH, rien d’écrit', async () => {
    const { m } = await prepare(plain, 2500);
    await refused(m, { confirmed_breakage: 3000 }, 409, 'BREAKAGE_MISMATCH');
    // Une casse confirmée trop basse est refusée de la même façon.
    await refused(m, { confirmed_breakage: 2499 }, 409, 'BREAKAGE_MISMATCH');
    expect(await txs(m)).toEqual([]);
    // Le montant exact passe ensuite.
    expect((await post(`/v1/media/${m.id}/release`, { confirmed_breakage: 2500 })).status).toBe(
      200,
    );
  });

  it('solde payé nul et casse confirmée non nulle : 409 BREAKAGE_MISMATCH, rien d’écrit', async () => {
    const { m } = await prepare(plain, 0);
    await refused(m, { confirmed_breakage: 100 }, 409, 'BREAKAGE_MISMATCH');
    expect(await txs(m)).toEqual([]);
  });

  it('deux restitutions simultanées, clés distinctes : une seule casse écrite', async () => {
    const { m } = await prepare(plain, 1800);
    const release = () => post(`/v1/media/${m.id}/release`, { confirmed_breakage: 1800 });
    const [first, second] = await Promise.all([release(), release()]);
    // La seconde attend le verrou, lit un bracelet déjà rendu et répond sans rien écrire (FR-017).
    expect([first.status, second.status]).toEqual([200, 200]);
    expect(
      await rows(
        `SELECT count(*)::int AS n FROM audit_log WHERE action = 'MEDIA_RELEASED' AND object_id = $1`,
        [m.id],
      ),
    ).toEqual([{ n: 1 }]);
    const written = (await txs(m)).filter((t) => t.type === 'BREAKAGE');
    expect(written).toHaveLength(1);
    expect(await byPurpose(written[0]!.id)).toMatchObject({ WALLET_PAID: 1800 });
    await sound();
  });

  it('crédits offerts et caution à rendre : un refus ne laisse ni caution rendue, ni PROMO_EXPIRY, ni BREAKAGE', async () => {
    const { m } = await prepare(separate, 3000);
    const before = (await txs(m)).map((t) => t.type);
    await refused(
      m,
      { refund_deposit_by: CASH, cash_session_id: session.sessionId, confirmed_breakage: 2999 },
      409,
      'BREAKAGE_MISMATCH',
    );
    expect((await txs(m)).map((t) => t.type)).toEqual(before);
    await refused(
      m,
      { refund_deposit_by: CASH, cash_session_id: session.sessionId },
      422,
      'BREAKAGE_CONFIRMATION_REQUIRED',
    );
    expect((await txs(m)).map((t) => t.type)).toEqual(before);
    expect(before).toContain('PROMO_CREDIT');
    expect(before).not.toContain('PROMO_EXPIRY');
  });

  it('solde payé restant et champ absent : 422 BREAKAGE_CONFIRMATION_REQUIRED, rien d’écrit', async () => {
    const { m } = await prepare(plain, 800);
    await refused(m, {}, 422, 'BREAKAGE_CONFIRMATION_REQUIRED');
    await refused(m, { tap: tapBody(m, next()) }, 422, 'BREAKAGE_CONFIRMATION_REQUIRED');
  });

  it('solde payé nul : champ absent ou à 0 accepté, aucune écriture de casse', async () => {
    const { m } = await prepare(plain, 0);
    expect((await post(`/v1/media/${m.id}/release`, {})).status).toBe(200);
    const { m: other } = await prepare(plain, 0);
    expect((await post(`/v1/media/${other.id}/release`, { confirmed_breakage: 0 })).status).toBe(
      200,
    );
    expect(await txs(other)).toEqual([]);
    // Un montant non nul sur un solde nul est une casse inventée : refusée.
    const { m: third } = await prepare(plain, 0);
    await refused(third, { confirmed_breakage: 10 }, 409, 'BREAKAGE_MISMATCH');
  });

  it('valeurs invalides : négative, chaîne, décimale, hors entier sûr : 400, rien d’écrit', async () => {
    const { m } = await prepare(plain, 500);
    for (const bad of [-1, '500', 500.5, null, Number.MAX_SAFE_INTEGER + 2, {}]) {
      const before = await footprint();
      const res = await post(`/v1/media/${m.id}/release`, { confirmed_breakage: bad });
      expect(res.status).toBe(400);
      expect(await footprint()).toEqual(before);
    }
  });

  it('casse confirmée d’un autre bracelet : refusée (comparée au solde de CE bracelet)', async () => {
    const { m: small } = await prepare(plain, 100);
    const { m: big } = await prepare(plain, 9000);
    await refused(small, { confirmed_breakage: 9000 }, 409, 'BREAKAGE_MISMATCH');
    await refused(big, { confirmed_breakage: 100 }, 409, 'BREAKAGE_MISMATCH');
  });

  it('idempotence : même clé et même corps, même réponse ; même clé et autre montant, refus d’idempotence', async () => {
    const { m } = await prepare(plain, 700);
    const key = randomUUID();
    const first = await post(`/v1/media/${m.id}/release`, { confirmed_breakage: 700 }, key);
    expect(first.status).toBe(200);
    const replay = await post(`/v1/media/${m.id}/release`, { confirmed_breakage: 700 }, key);
    expect(replay.headers['idempotency-replayed']).toBe('true');
    expect(replay.body).toEqual(first.body);
    const other = await post(`/v1/media/${m.id}/release`, { confirmed_breakage: 701 }, key);
    expect(other.status).toBe(409);
    expect(other.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect((await txs(m)).length).toBe(1);
  });

  it('deux restitutions concurrentes, clés différentes : une seule casse écrite', async () => {
    const { m } = await prepare(plain, 1200);
    const results = await Promise.all(
      [1, 2].map(() => post(`/v1/media/${m.id}/release`, { confirmed_breakage: 1200 })),
    );
    // La seconde attend le verrou du bracelet et le trouve restitué.
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect((await txs(m)).map((t) => t.type)).toEqual(['BREAKAGE']);
    await sound();
  });

  it('paiement entre l’affichage et l’appel : le solde réel prime, la casse affichée est refusée', async () => {
    const { m, walletId } = await prepare(plain, 1000);
    await withOwner((db) =>
      creditWallet(db, { operatorId: w.ops.a, ledgerId: w.ids.ledgerA, walletId, amount: 500 }),
    );
    await refused(m, { confirmed_breakage: 1000 }, 409, 'BREAKAGE_MISMATCH');
    expect((await post(`/v1/media/${m.id}/release`, { confirmed_breakage: 1500 })).status).toBe(
      200,
    );
    await sound();
  });
});
