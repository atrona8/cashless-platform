// Intégration : casse à la restitution (ADR-302, ADR-307 ; FR-003, FR-004, SC-002 ; contrat `releaseMedia`). Le solde
// payé d'un bracelet rendu devient de la casse, définitive : clé `breakage:<portefeuille>:<n°>`, partage par le calcul
// de l'étape de clôture, aucune écriture pour un portefeuille à zéro, caution non touchée (C-004).
// Mission RS (WP13, ADR-412, ADR-411) : le guichet confirme la casse (`confirmed_breakage`), le serveur la compare au
// solde payé réel ; les cas de refus sont dans `release-confirmed-breakage.spec.ts`.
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

describe('casse à la restitution', () => {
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
      separate = await createBatch(db, { ...base, depositAmount: 1000, depositMode: 'SEPARATE' });
    });
    app = await createTestApp({ identity: w.idp });
  });

  afterAll(async () => {
    await app.close();
  });

  it('SC-002 : 3 000 UV et une caution de 1 000 : 1 000 rendus, 3 000 en casse, bracelet rendu à solde nul', async () => {
    const { m, walletId } = await prepare(separate, 3000);
    const res = await post(`/v1/media/${m.id}/release`, {
      tap: tapBody(m, next()),
      refund_deposit_by: CASH,
      cash_session_id: session.sessionId,
      confirmed_breakage: 3000,
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      media_status: 'RELEASED',
      cash_to_hand_back: 1000,
      cash_session_id: session.sessionId,
    });
    const written = await txs(m);
    // Ordre : caution, puis casse (aucun crédit offert dans ce lot) ; la restitution vient à solde nul.
    expect(written.map((t) => t.type)).toEqual(['DEPOSIT_TAKEN', 'DEPOSIT_REFUNDED', 'BREAKAGE']);
    expect(written[2]!.idempotency_key).toBe(`breakage:${walletId}:1`);
    // Caution : 1 000 rendus, ni plus ni moins (C-004).
    const lines = await rows<{ amount: string }>(
      `SELECT p.amount::text FROM posting p JOIN account a ON a.id = p.account_id
        WHERE p.transaction_id = $1 AND a.code = $2`,
      [written[1]!.id, session.code],
    );
    expect(lines.map((l) => Number(l.amount))).toEqual([-1000]);
    // Casse : 3 000 débités du portefeuille, 3 000 crédités aux comptes de casse, jamais un débit de casse.
    const casse = await byPurpose(written[2]!.id);
    expect(casse.WALLET_PAID).toBe(3000);
    const credits = Object.entries(casse).filter(([purpose]) => purpose !== 'WALLET_PAID');
    expect(credits.reduce((sum, [, amount]) => sum + amount, 0)).toBe(-3000);
    expect(credits.every(([, amount]) => amount < 0)).toBe(true);
    expect(await rows('SELECT wallet_spendable($1)::int AS s', [walletId])).toEqual([{ s: 0 }]);
    expect(await rows('SELECT status FROM media WHERE id = $1', [m.id])).toEqual([
      { status: 'RELEASED' },
    ]);
    await sound();
  });

  it('portefeuille à zéro : aucune écriture de casse ; rejeu et seconde demande : aucune écriture de plus', async () => {
    const { m } = await prepare(plain, 0);
    const first = await post(`/v1/media/${m.id}/release`, {});
    expect(first.status).toBe(200);
    expect(await txs(m)).toEqual([]);

    const { m: paid } = await prepare(plain, 800);
    const body = { tap: tapBody(paid, next()), confirmed_breakage: 800 };
    const release = await post(`/v1/media/${paid.id}/release`, body);
    expect(release.status).toBe(200);
    const count = (await txs(paid)).length;
    expect(count).toBe(1);
    // Autre clé d'idempotence : le bracelet est déjà rendu, la clé `breakage:` n'est pas réécrite.
    const again = await post(`/v1/media/${paid.id}/release`, {});
    expect(again.status).toBe(200);
    expect((await txs(paid)).length).toBe(count);
    expect(
      await rows(
        `SELECT count(*)::int AS n FROM journal_transaction WHERE idempotency_key LIKE 'breakage:%' AND media_id = $1`,
        [paid.id],
      ),
    ).toEqual([{ n: 1 }]);
    await sound();
  });

  it('un rattachement ultérieur du bracelet rendu : une autre clé de casse (n° du rattachement), jamais celle du premier', async () => {
    const { m, walletId } = await prepare(plain, 400);
    expect((await post(`/v1/media/${m.id}/release`, { confirmed_breakage: 400 })).status).toBe(200);
    const [tx] = await txs(m);
    expect(tx!.idempotency_key).toBe(`breakage:${walletId}:1`);
  });

  describe('événement au règlement (SPEC §12.1 : plus de casse au guichet)', () => {
    const release = (m: SeededMedia, confirmed: number) =>
      post(`/v1/media/${m.id}/release`, {
        tap: tapBody(m, next()),
        confirmed_breakage: confirmed,
      });
    /** Le passage lui-même est couvert par les suites de clôture : ici seul le statut compte. */
    const setStatus = (db: Parameters<Parameters<typeof withOwner>[0]>[0], status: string) =>
      db.query(
        `SELECT set_config('app.event_status_change', 'on', false);
         UPDATE event SET status = '${status}' WHERE id = '${w.ids.eventA}';
         SELECT set_config('app.event_status_change', '', false)`,
      );
    afterEach(() => withOwner((db) => setStatus(db, 'LIVE')));

    it('solde restant : 422, rien n’est écrit ; bracelet déjà vidé : restitué', async () => {
      const paid = await prepare(plain, 700);
      const empty = await prepare(plain, 0);
      await withOwner((db) => setStatus(db, 'SETTLING'));
      const refused = await release(paid.m, 700);
      expect([refused.status, refused.body.code]).toEqual([422, 'VALIDATION_FAILED']);
      expect((await txs(paid.m)).filter((t) => t.type === 'BREAKAGE')).toEqual([]);
      expect(await rows('SELECT status FROM media WHERE id = $1', [paid.m.id])).toEqual([
        { status: 'ACTIVE' },
      ]);
      const done = await release(empty.m, 0);
      expect([done.status, done.body.media_status]).toEqual([200, 'RELEASED']);
    });

    it('restitution pendant le passage : le solde n’est pas versé en casse après lui', async () => {
      const paid = await prepare(plain, 900);
      const empty = await prepare(plain, 0);
      const results = await withOwner(async (db) => {
        // Le passage en cours tient le verrou d'autorité de `set_event_status`, non validé.
        await db.query('BEGIN');
        await db.query(
          `SELECT pg_advisory_xact_lock(hashtextextended('debit-authority:' || $1, 0))`,
          [w.ids.ledgerA],
        );
        await setStatus(db, 'SETTLING');
        const emptied = await release(empty.m, 0);
        let settled = false;
        const pending = release(paid.m, 900).then((res) => {
          settled = true;
          return res;
        });
        const waiting = async () =>
          (await rows(`SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND NOT granted`)).length;
        const until = Date.now() + 10_000;
        while (!settled && (await waiting()) === 0 && Date.now() < until)
          await new Promise((resolve) => setTimeout(resolve, 20));
        await db.query('COMMIT');
        return [emptied, await pending] as const;
      });
      // Le bracelet vidé n'écrit rien : il n'attend pas le passage.
      expect(results[0].status).toBe(200);
      expect([results[1].status, results[1].body.code]).toEqual([422, 'VALIDATION_FAILED']);
      expect((await txs(paid.m)).filter((t) => t.type === 'BREAKAGE')).toEqual([]);
      await sound();
    });
  });
});
