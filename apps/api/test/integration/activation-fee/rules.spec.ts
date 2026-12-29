// Frais d'activation : réponses du porteur du 27/12/2026 (ADR-441 points 7 et 8) et chemins que la
// première relecture a trouvés sans test (self-rattachement, /me/wallets, CLOSING, POOL).
import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { resolveProblem } from '../../../src/errors/problem.filter';
import { ClaimHasher } from '../../../src/kms/claim-hash';
import { generateClaimCode } from '@cashless/tag-format';
import { createCashWorld, type CashWorld } from '../../support/cash-fixtures';
import { withOwner } from '../../support/db';
import {
  createCustomerWallet,
  createTestCustomer,
  type TestCustomer,
} from '../../support/fake-customer';
import {
  activateMedia,
  createBatch,
  ledgerIsSound,
  ownerRows as rows,
  tapBody,
  type SeededMedia,
} from '../../support/media-fixtures';
import { mediaState, setActivationFee, takenOn } from './fixtures';

describe('frais d’activation : bracelets qui comptent, plafond, app, clôture', () => {
  let c: CashWorld;

  const fee = (amount: number | null) => setActivationFee(c.w.ops.a, c.w.ids.eventA, amount);

  beforeAll(async () => {
    c = await createCashWorld();
  }, 180_000);
  afterAll(async () => {
    await c.close();
  });
  beforeEach(() => fee(1000));
  afterEach(async () => {
    expect(await ledgerIsSound(c.w.ids.ledgerA)).toEqual({ unbalanced: 0, drift: 0 });
  });

  const asOperator = (sql: string, params: unknown[]) =>
    withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [c.w.ops.a]);
      return db.query(sql, params);
    });

  const loaded = (funds: number, customer?: TestCustomer) =>
    withOwner(async (db) => {
      const who = customer ?? (await createTestCustomer(db, c.w.ops.a));
      const { walletId } = await createCustomerWallet(db, {
        operatorId: c.w.ops.a,
        ledgerId: c.w.ids.ledgerA,
        customerId: who.customerId,
        funds,
      });
      return walletId;
    });
  const attached = async (batchId: string, walletId: string): Promise<SeededMedia> => {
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

  describe('seuls les bracelets utilisables comptent', () => {
    it('bloqué : hors du minimum, rien de pris ; débloqué : de nouveau dû', async () => {
      const walletId = await loaded(0);
      const ok = await attached(c.batches.plain, walletId);
      const blocked = await attached(c.batches.fromBalance, walletId);
      await rows(`UPDATE event SET lost_media_policy = 'REACTIVATE' WHERE id = $1`, [
        c.w.ids.eventA,
      ]);
      await rows(`UPDATE media SET status = 'SUSPENDED' WHERE id = $1`, [blocked.id]);
      const first = await c.topup(c.topupBody(ok, 1000));
      expect(first.status).toBe(201);
      expect(await takenOn(blocked.id)).toEqual([]);
      expect((await mediaState(blocked.id)).pending).toBe(1);
      await rows(`UPDATE media SET status = 'ACTIVE' WHERE id = $1`, [blocked.id]);
      expect((await c.topup(c.topupBody(ok, 2999))).body.minimum_amount).toBe(3000);
      expect((await c.topup(c.topupBody(ok, 3000))).status).toBe(201);
      expect(await takenOn(blocked.id)).toEqual(['ACTIVATION_FEE:1000', 'DEPOSIT_TAKEN:2000']);
    });

    it('bloqué puis remplacé : le remplaçant doit ses frais', async () => {
      const walletId = await loaded(0);
      const ok = await attached(c.batches.plain, walletId);
      const lost = await attached(c.batches.plain, walletId);
      await rows(`UPDATE media SET status = 'SUSPENDED' WHERE id = $1`, [lost.id]);
      await c.topup(c.topupBody(ok, 1000));
      const next = await c.fresh(c.batches.plain);
      await asOperator('SELECT replace_media($1, $2)', [lost.id, next.id]);
      expect((await c.topup(c.topupBody(ok, 999))).body.minimum_amount).toBe(1000);
      expect((await c.topup(c.topupBody(ok, 1000))).status).toBe(201);
      expect(await takenOn(next.id)).toEqual(['ACTIVATION_FEE:1000']);
    });

    it('réemploi (POOL) : un nouveau rattachement repaie', async () => {
      const batch = await withOwner((db) =>
        createBatch(db, {
          operatorId: c.w.ops.a,
          organizerId: c.w.ids.organizerA,
          eventId: c.w.ids.eventA,
          status: 'ACTIVE',
        }),
      );
      await rows(`UPDATE media_batch SET reuse_policy = 'POOL' WHERE id = $1`, [batch]);
      const m = await c.fresh(batch);
      await c.activate(m);
      await c.topup(c.topupBody(m, 1000));
      expect((await mediaState(m.id)).pending).toBe(0);
      await asOperator('SELECT release_media($1)', [m.id]);
      await rows(`UPDATE media SET status = 'ISSUED' WHERE id = $1`, [m.id]);
      await withOwner(async (db) => {
        await db.query(`SELECT set_config('app.operator_id', $1, false)`, [c.w.ops.a]);
        const wallet = await db.query<{ id: string }>('SELECT open_event_wallet($1) AS id', [
          c.w.ids.eventA,
        ]);
        await activateMedia(db, {
          operatorId: c.w.ops.a,
          eventId: c.w.ids.eventA,
          walletId: wallet.rows[0]!.id,
          mediaIds: [m.id],
        });
      });
      expect((await mediaState(m.id)).pending).toBe(1);
      expect((await c.topup(c.topupBody(m, 999))).body.minimum_amount).toBe(1000);
    });
  });

  describe('jamais au-dessus du plafond anonyme (ADR-441, point 8)', () => {
    const refused = { code: 'CL160' };

    it('refus rendu en 422 avec un détail qui dit pourquoi', () => {
      expect(resolveProblem(refused)).toMatchObject({
        code: 'VALIDATION_FAILED',
        status: 422,
        detail: expect.stringContaining('plafond') as string,
      });
    });

    it('plafond changé en dernier', async () => {
      // Frais 1 000, caution 2 000 du lot : 2 999 ne les contient pas.
      await expect(c.setCaps({ maxBalance: 2999, monthly: null })).rejects.toMatchObject(refused);
      await expect(c.setCaps({ maxBalance: null, monthly: 2999 })).rejects.toMatchObject(refused);
      const restore = await c.setCaps({ maxBalance: 3000, monthly: null });
      await restore();
    });

    it('règle de frais changée en dernier', async () => {
      await fee(null);
      const restore = await c.setCaps({ maxBalance: 3000, monthly: null });
      try {
        await expect(fee(1001)).rejects.toMatchObject(refused);
        await fee(1000);
      } finally {
        await restore();
      }
    });

    it('caution d’un lot changée en dernier', async () => {
      const restore = await c.setCaps({ maxBalance: 3000, monthly: null });
      try {
        await expect(
          withOwner((db) =>
            createBatch(db, {
              operatorId: c.w.ops.a,
              organizerId: c.w.ids.organizerA,
              eventId: c.w.ids.eventA,
              depositAmount: 2001,
              depositMode: 'FROM_BALANCE',
            }),
          ),
        ).rejects.toMatchObject(refused);
      } finally {
        await restore();
      }
    });

    it('frais du moyen de paiement compris s’ils sont au festivalier', async () => {
      await withOwner(async (db) => {
        const holder = await db.query<{ id: string }>(
          'SELECT funds_holder_id AS id FROM ledger WHERE id = $1',
          [c.w.ids.ledgerA],
        );
        const config = await db.query<{ id: string }>(
          `INSERT INTO psp_configuration (operator_id, organizer_id, method, provider,
                  holder_party_id, secret_ref, compliance_ref, status, is_default, valid_from,
                  created_by, approved_by, activated_at)
           VALUES ($1, $2, 'WAVE', 'WAVE', $3, $4, 'KYB-TEST', 'ACTIVE', true, '2026-01-01',
                   $5, $6, now()) RETURNING psp_configuration_id AS id`,
          [
            c.w.ops.a,
            c.w.ids.organizerA,
            holder.rows[0]!.id,
            `psp/${holder.rows[0]!.id}/test-cap`,
            c.w.operatorAdminA.userId,
            c.w.organizerAdminA.userId,
          ],
        );
        await db.query(
          `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose,
                  beneficiary_purpose, basis, rate_bps, trigger, valid_from)
           VALUES ($1, 'PSP_CONFIGURATION', $2, 'ORG_FPSP', 'PSP_FRAIS', 'TOPUP_AMOUNT', 150,
                   'REALTIME', '2026-01-01')`,
          [c.w.ops.a, config.rows[0]!.id],
        );
        await db.query(
          `INSERT INTO config_version (operator_id, scope_type, scope_id, version, valid_from,
                                       settings)
           VALUES ($1, 'EVENT', $2, 0, clock_timestamp(), '{"psp_fee_bearer":"CUSTOMER"}')`,
          [c.w.ops.a, c.w.ids.eventA],
        );
      });
      // 3 000 nets demandent 3 046 à payer (1,5 %).
      await expect(c.setCaps({ maxBalance: 3045, monthly: null })).rejects.toMatchObject(refused);
      const restore = await c.setCaps({ maxBalance: 3046, monthly: null });
      await restore();
      await asOperator(
        `INSERT INTO config_version (operator_id, scope_type, scope_id, version, valid_from, settings)
         VALUES ($1, 'EVENT', $2, 0, clock_timestamp(), '{}')`,
        [c.w.ops.a, c.w.ids.eventA],
      );
    });
  });

  describe('app du festivalier', () => {
    const bracelet = async (batchId: string) => {
      const m = await c.fresh(batchId);
      const code = generateClaimCode(randomBytes);
      const hash = c.app.get(ClaimHasher, { strict: false }).claimCodeHash(code);
      await rows(
        `INSERT INTO claim_code (operator_id, batch_id, code_hash, media_id, associated_at)
         VALUES ($1, $2, $3, $4, now())`,
        [c.w.ops.a, batchId, hash, m.id],
      );
      await rows('UPDATE media SET claim_code_hash = $2 WHERE id = $1', [m.id, hash]);
      return { m, code };
    };

    it.each([
      [3000, ['ACTIVATION_FEE:1000', 'DEPOSIT_TAKEN:2000']],
      [2999, []],
    ])('self-rattachement, solde payé %d', async (funds, taken) => {
      await rows('UPDATE event SET activation_modes = $2 WHERE id = $1', [
        c.w.ids.eventA,
        ['DESK', 'SELF_APP'],
      ]);
      const customer = await withOwner((db) => createTestCustomer(db, c.w.ops.a));
      const walletId = await loaded(funds, customer);
      const { m, code } = await bracelet(c.batches.fromBalance);
      const res = await request(c.app.getHttpServer())
        .post('/v1/me/media')
        .set(customer.headers)
        .set('Idempotency-Key', randomUUID())
        .send({ claim_code: code, wallet_id: walletId });
      expect(res.status).toBe(201);
      expect(await takenOn(m.id)).toEqual(taken);
      expect((await mediaState(m.id)).pending).toBe(taken.length > 0 ? 0 : 1);
    });

    it('GET /me/wallets : minimum donné tant que rien n’est payé', async () => {
      const customer = await withOwner((db) => createTestCustomer(db, c.w.ops.a));
      const walletId = await loaded(0, customer);
      const m = await attached(c.batches.fromBalance, walletId);
      const list = async () =>
        (await request(c.app.getHttpServer()).get('/v1/me/wallets').set(customer.headers)).body
          .data[0] as { minimum_first_credit?: number };
      expect((await list()).minimum_first_credit).toBe(3000);
      await c.topup(c.topupBody(m, 3000));
      expect((await list()).minimum_first_credit).toBeUndefined();
    });
  });

  // En dernier : l'événement ne revient pas en service.
  it('rattachement après la fin des ventes : rien pris, la marque reste', async () => {
    const walletId = await loaded(5000);
    await asOperator(`SELECT set_event_status($1, 'CLOSING', $2)`, [
      c.w.ids.eventA,
      c.w.operatorAdminA.userId,
    ]);
    const m = await c.fresh(c.batches.fromBalance);
    const [seq] = await rows<{ n: number }>(
      'SELECT count(*)::int AS n FROM media_tap WHERE media_id = $1',
      [m.id],
    );
    const res = await request(c.app.getHttpServer())
      .post('/v1/media/activations')
      .set(c.device.headers)
      .set('Idempotency-Key', randomUUID())
      .set(
        'X-Staff-Authorization',
        `Bearer ${await c.w.idp.staffToken(c.w.cashierA, c.device.deviceId)}`,
      )
      .send({
        tap: tapBody(m, seq!.n + 100),
        channel: 'DESK',
        wallet_id: walletId,
        occurred_at: new Date().toISOString(),
      });
    expect(res.status).toBe(201);
    expect(await takenOn(m.id)).toEqual([]);
    expect((await mediaState(m.id)).pending).toBe(1);
  });
});
