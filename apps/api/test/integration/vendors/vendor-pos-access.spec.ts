// Habilitation des vendeurs par point de vente (mission AL, WP10, T044 à T047 ; FR-013, FR-014 ;
// ADR-277 points 2, 6 et 7). Back-office par la route (`setVendorPosAccess`), terminaux HTTPS réels
// : session, liste, vente, annulation, QR commerçant, demande d'annulation et lot hors ligne.
// Écritures directes en base : amorçage seulement (second point de vente, personnes, terminal
// déplacé, session posée à la main).
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows } from '../../support/media-fixtures';
import { ProcessingWorld } from '../offline/processing-fixtures';
import { PIN, type PayTerminal } from '../payments/payments-fixtures';
import { QrWorld } from '../payment-requests/qr-fixtures';
import { asOperator, seedPos, seedVendor, type SeededPos } from './vendor-fixtures';

jest.setTimeout(240_000);

describe('Habilitation des vendeurs par point de vente (WP10)', () => {
  let world: ProcessingWorld;
  let qr: QrWorld;
  let app: INestApplication;
  let admin: TestPerson;
  let otherAdmin: TestPerson;
  let adminB: TestPerson;
  let operatorAdmin: TestPerson;
  let organizerAdmin: TestPerson;
  /** Second point de vente du même commerçant. */
  let posA2: string;
  /** Point de vente d'un autre commerçant du même prestataire. */
  let otherPos: SeededPos;

  const pw = () => world.pw;
  const code = (res: { status: number; body: Record<string, unknown> }) => [
    res.status,
    res.body.code,
  ];
  const as = (person: TestPerson) => ({
    get: (path: string) =>
      request(app.getHttpServer()).get(`/v1${path}`).set('Authorization', `Bearer ${person.token}`),
    put: (path: string, body: unknown, key: string = randomUUID()) =>
      request(app.getHttpServer())
        .put(`/v1${path}`)
        .set('Authorization', `Bearer ${person.token}`)
        .set('Idempotency-Key', key)
        .send(body as object),
  });
  const setAccess = (vendorId: string, body: unknown, person = admin) =>
    as(person).put(`/vendors/${vendorId}/pos-access`, body);
  const select = async (vendorId: string, ...posIds: string[]) => {
    const res = await setAccess(vendorId, { access: 'SELECTED', pos_ids: posIds });
    expect(res.status).toBe(200);
    return res;
  };
  const all = async (vendorId: string) =>
    expect((await setAccess(vendorId, { access: 'ALL' })).status).toBe(200);

  /** Vendeur neuf du commerçant du jeu d'essai, PIN connu. */
  const newVendor = async () => {
    const pinHash = await pw().hasher.hash(PIN);
    return withOwner((db) =>
      seedVendor(db, {
        operatorId: pw().w.ops.a,
        merchantId: pw().pos.merchantId,
        actorId: pw().w.operatorAdminA.userId,
        displayName: `Vendeur ${randomUUID().slice(0, 8)}`,
        pinHash,
      }),
    );
  };
  const terminal = (vendorId: string, posId?: string) =>
    pw().terminal({ mode: 'KEYPAD_TPE', vendorId, ...(posId ? { posId } : {}) });
  const open = (t: PayTerminal, vendorId: string) =>
    t.t.request(pw().api.baseUrl, pw().api.tls.serverCaPem, {
      method: 'POST',
      path: '/vendor-sessions',
      body: { vendor_id: vendorId, pin: PIN },
      idempotencyKey: randomUUID(),
    });
  const listed = async (t: PayTerminal) => {
    const res = await t.t.request(pw().api.baseUrl, pw().api.tls.serverCaPem, {
      method: 'GET',
      path: '/vendor-sessions/vendors',
    });
    expect(res.status).toBe(200);
    expect(contractViolations('TerminalVendorList', res.body)).toEqual([]);
    return (res.body.data as Array<{ vendor_id: string }>).map((v) => v.vendor_id);
  };
  const sell = async (t: PayTerminal) => {
    const [media] = await pw().media(1);
    const tapId = await pw().readTap(t, media!);
    return pw().pay(t, pw().keypadBody(t, { tap_id: tapId }));
  };

  beforeAll(async () => {
    world = await ProcessingWorld.create();
    qr = new QrWorld(pw());
    const { w } = pw();
    posA2 = randomUUID();
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO point_of_sale (id, operator_id, participation_id, name)
         VALUES ($1, $2, $3, 'Terrasse')`,
        [posA2, w.ops.a, pw().pos.participationId],
      );
      otherPos = await seedPos(db, { operatorId: w.ops.a, eventId: w.ids.eventA });
      const person = (
        operatorId: string,
        role: 'MERCHANT_ADMIN' | 'OPERATOR_ADMIN' | 'ORGANIZER_ADMIN',
        scopeType: 'MERCHANT' | 'OPERATOR' | 'ORGANIZER',
        scopeId: string,
      ) => w.idp.createPerson(db, { operatorId, roles: [{ role, scopeType, scopeId }] });
      admin = await person(w.ops.a, 'MERCHANT_ADMIN', 'MERCHANT', pw().pos.merchantId);
      otherAdmin = await person(w.ops.a, 'MERCHANT_ADMIN', 'MERCHANT', otherPos.merchantId);
      const merchantB = randomUUID();
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code, parent_id)
         VALUES ($1, 'MERCHANT', $2, 'Commerçant B', 'SN', $3)`,
        [merchantB, w.ops.b, w.ids.organizerB],
      );
      adminB = await person(w.ops.b, 'MERCHANT_ADMIN', 'MERCHANT', merchantB);
      operatorAdmin = await person(w.ops.a, 'OPERATOR_ADMIN', 'OPERATOR', w.ops.a);
      organizerAdmin = await person(w.ops.a, 'ORGANIZER_ADMIN', 'ORGANIZER', w.ids.organizerA);
    });
    app = await createTestApp({ identity: w.idp, vendorPin: true });
  });
  afterAll(async () => {
    await app?.close();
    await world?.close();
  });

  describe('setVendorPosAccess (T047)', () => {
    it('ALL par défaut ; SELECTED puis ALL, lus sur la fiche et la liste ; audit', async () => {
      const vendorId = await newVendor();
      const before = await as(admin).get(`/vendors/${vendorId}`);
      expect(before.body.pos_access).toEqual({ access: 'ALL' });

      const res = await select(vendorId, posA2, pw().pos.posId);
      expect(contractViolations('Vendor', res.body)).toEqual([]);
      const posIds = [posA2, pw().pos.posId].sort();
      expect(res.body.pos_access).toEqual({ access: 'SELECTED', pos_ids: posIds });
      expect((await as(admin).get(`/vendors/${vendorId}`)).body.pos_access).toEqual(
        res.body.pos_access,
      );
      const page = await as(admin).get(`/merchants/${pw().pos.merchantId}/vendors?limit=100`);
      expect(
        (page.body.data as Array<Record<string, unknown>>).find((v) => v.vendor_id === vendorId)
          ?.pos_access,
      ).toEqual(res.body.pos_access);

      await all(vendorId);
      const audit = await ownerRows<{ actor_id: string; before: unknown; after: unknown }>(
        `SELECT actor_id, before, after FROM audit_log
          WHERE object_id = $1 AND action = 'VENDOR_POS_ACCESS_CHANGED' ORDER BY seq`,
        [vendorId],
      );
      expect(audit).toEqual([
        {
          actor_id: admin.userId,
          before: { pos_access: { access: 'ALL' } },
          after: { pos_access: { access: 'SELECTED', pos_ids: posIds } },
        },
        {
          actor_id: admin.userId,
          before: { pos_access: { access: 'SELECTED', pos_ids: posIds } },
          after: { pos_access: { access: 'ALL' } },
        },
      ]);
    });

    it('même clé : réponse rejouée, une seule ligne d’historique', async () => {
      const vendorId = await newVendor();
      const key = randomUUID();
      const body = { access: 'SELECTED', pos_ids: [posA2] };
      const path = `/vendors/${vendorId}/pos-access`;
      const first = await as(admin).put(path, body, key);
      const again = await as(admin).put(path, body, key);
      expect([first.status, again.status]).toEqual([200, 200]);
      expect(again.body).toEqual(first.body);
      expect(
        await ownerRows('SELECT 1 FROM vendor_pos_authorization WHERE vendor_id = $1', [vendorId]),
      ).toHaveLength(1);
    });

    it('corps refusés et point de vente d’un autre commerçant : 422, rien d’écrit', async () => {
      const vendorId = await newVendor();
      for (const body of [
        {},
        { access: 'NONE' },
        { access: 'SELECTED' },
        { access: 'SELECTED', pos_ids: [] },
        { access: 'SELECTED', pos_ids: [posA2, posA2] },
        { access: 'SELECTED', pos_ids: ['pas-un-uuid'] },
        { access: 'SELECTED', pos_ids: Array.from({ length: 101 }, () => randomUUID()) },
        { access: 'ALL', pos_ids: [posA2] },
        { access: 'ALL', autre: 1 },
        { access: 'SELECTED', pos_ids: [otherPos.posId] },
        { access: 'SELECTED', pos_ids: [posA2, randomUUID()] },
      ]) {
        const res = await setAccess(vendorId, body);
        expect([JSON.stringify(body).slice(0, 80), ...code(res)]).toEqual([
          JSON.stringify(body).slice(0, 80),
          422,
          'VALIDATION_FAILED',
        ]);
      }
      expect(
        await ownerRows('SELECT 1 FROM vendor_pos_authorization WHERE vendor_id = $1', [vendorId]),
      ).toHaveLength(0);
    });

    it('rôles et isolement : 404 hors périmètre, 403 pour un rôle non admis', async () => {
      const vendorId = await newVendor();
      const body = { access: 'SELECTED', pos_ids: [posA2] };
      expect(code(await setAccess(vendorId, body, otherAdmin))).toEqual([404, 'NOT_FOUND']);
      expect(code(await setAccess(vendorId, body, adminB))).toEqual([404, 'NOT_FOUND']);
      // Commerçant externe : l'organisateur n'en gère pas les vendeurs.
      expect(code(await setAccess(vendorId, body, organizerAdmin))).toEqual([404, 'NOT_FOUND']);
      expect(code(await setAccess(vendorId, body, operatorAdmin))).toEqual([403, 'FORBIDDEN']);
      expect(code(await setAccess(randomUUID(), body))).toEqual([404, 'NOT_FOUND']);
      expect(
        await ownerRows('SELECT 1 FROM vendor_pos_authorization WHERE vendor_id = $1', [vendorId]),
      ).toHaveLength(0);
    });
  });

  describe('connexion récente (renforcement)', () => {
    it('authentification de plus de 5 minutes : 401 REAUTH_REQUIRED, rien d’écrit', async () => {
      const vendorId = await newVendor();
      const token = await pw().w.idp.accessToken(admin.subject, {
        auth_time: Math.floor(Date.now() / 1000) - 600,
      });
      const res = await setAccess(
        vendorId,
        { access: 'SELECTED', pos_ids: [posA2] },
        { ...admin, token },
      );
      expect(code(res)).toEqual([401, 'REAUTH_REQUIRED']);
      const rows = await ownerRows('SELECT 1 FROM vendor_pos_authorization WHERE vendor_id = $1', [
        vendorId,
      ]);
      expect(rows).toHaveLength(0);
    });
  });

  describe('contrôle sur les terminaux (T046, T047)', () => {
    it('liste et ouverture de session : seuls les vendeurs habilités sur le point de vente', async () => {
      const vendorId = await newVendor();
      const t = await pw().terminal({ mode: 'KEYPAD_TPE', session: false });
      expect(await listed(t)).toContain(vendorId);
      await select(vendorId, posA2);
      expect(await listed(t)).not.toContain(vendorId);
      const refused = await open(t, vendorId);
      expect(code(refused)).toEqual([401, 'VENDOR_PIN_INVALID']);
      expect(
        await ownerRows('SELECT failed_attempts FROM vendor WHERE id = $1', [vendorId]),
      ).toEqual([{ failed_attempts: 0 }]);
      const t2 = await pw().terminal({ mode: 'KEYPAD_TPE', session: false, posId: posA2 });
      expect(await listed(t2)).toContain(vendorId);
      expect((await open(t2, vendorId)).status).toBe(201);
    });

    it('retrait, session ouverte : vente, QR, annulation et demande refusées à la requête suivante', async () => {
      const vendorId = await newVendor();
      const t = await terminal(vendorId);
      const [media] = await pw().media(1);
      const tapId = await pw().readTap(t, media!);
      const sale = await pw().pay(t, pw().keypadBody(t, { tap_id: tapId }));
      expect(sale.status).toBe(201);
      await select(vendorId, posA2);
      const footprint = await pw().footprint(t.t.deviceId);

      const refusedSale = await sell(t);
      expect(code(refusedSale)).toEqual([403, 'VENDOR_NOT_ALLOWED']);
      const refusedQr = await qr.create(t);
      expect([refusedQr.status, refusedQr.body.code]).toEqual([403, 'VENDOR_NOT_ALLOWED']);
      const refusedReversal = await t.t.request(
        pw().api.baseUrl,
        pw().api.tls.serverCaPem,
        {
          method: 'POST',
          path: `/payments/${String(sale.body.transaction_id)}/reversal`,
          body: {
            reason: 'INPUT_ERROR',
            comment: 'Erreur de saisie',
            occurred_at: new Date().toISOString(),
            vendor_session_id: t.sessionId,
          },
          idempotencyKey: t.t.seqKey(),
        },
        { headers: { 'x-authority-epoch': '0' } },
      );
      expect(code(refusedReversal)).toEqual([403, 'VENDOR_NOT_ALLOWED']);
      const refusedRequest = await t.t.request(pw().api.baseUrl, pw().api.tls.serverCaPem, {
        method: 'POST',
        path: '/device/sale-reversal-requests',
        body: {
          transaction_id: sale.body.transaction_id,
          reason: 'INPUT_ERROR',
          vendor_session_id: t.sessionId,
        },
        idempotencyKey: randomUUID(),
      });
      expect(code(refusedRequest)).toEqual([403, 'VENDOR_NOT_ALLOWED']);
      expect((await pw().footprint(t.t.deviceId)).sales).toBe(footprint.sales);

      await all(vendorId);
      expect((await sell(t)).status).toBe(201);
    });

    it('terminal déplacé vers un autre point de vente, session ouverte : jugé sur le nouveau', async () => {
      const vendorId = await newVendor();
      await select(vendorId, pw().pos.posId);
      const t = await terminal(vendorId);
      expect((await sell(t)).status).toBe(201);
      await pw().assign(t.t.deviceId, posA2);
      expect(code(await sell(t))).toEqual([403, 'VENDOR_NOT_ALLOWED']);
      await pw().assign(t.t.deviceId, otherPos.posId);
      await all(vendorId);
      expect(code(await sell(t))).toEqual([403, 'VENDOR_NOT_ALLOWED']);
    });

    /** QR commerçant créé tant que le vendeur est habilité, et son paiement par un festivalier. */
    const pendingQr = async (t: PayTerminal) => {
      const created = await qr.create(t);
      expect(created.status).toBe(201);
      const who = await qr.customer();
      return () => qr.pay(who, created.id, created.token);
    };
    const NOT_PENDING = [409, 'PAYMENT_REQUEST_NOT_PENDING'];
    const sales = async (t: PayTerminal) => (await pw().footprint(t.t.deviceId)).sales;

    it('QR créé puis vendeur retiré : paiement refusé, aucune vente ; rétabli, il passe', async () => {
      const vendorId = await newVendor();
      const t = await terminal(vendorId);
      const pay = await pendingQr(t);
      await select(vendorId, posA2);
      expect(code(await pay())).toEqual(NOT_PENDING);
      expect(await sales(t)).toBe(0);
      await all(vendorId);
      expect((await pay()).status).toBe(200);
      expect(await sales(t)).toBe(1);
    });

    it('QR créé puis terminal déplacé (point de vente, commerçant) : jugé au paiement', async () => {
      const vendorId = await newVendor();
      await select(vendorId, pw().pos.posId);
      const t = await terminal(vendorId);
      const pay = await pendingQr(t);
      await pw().assign(t.t.deviceId, posA2);
      expect(code(await pay())).toEqual(NOT_PENDING);
      await pw().assign(t.t.deviceId, otherPos.posId);
      expect(code(await pay())).toEqual(NOT_PENDING);
      await all(vendorId);
      expect(code(await pay())).toEqual(NOT_PENDING);
      expect(await sales(t)).toBe(0);
      // Vendeur ALL sur un autre point de vente de son commerçant : admis.
      await pw().assign(t.t.deviceId, posA2);
      expect((await pay()).status).toBe(200);
      // Vendeur encore habilité (SELECTED) : admis.
      await select(vendorId, posA2);
      expect((await (await pendingQr(t))()).status).toBe(200);
    });

    it('retrait en cours pendant le paiement : le paiement attend puis est refusé', async () => {
      const vendorId = await newVendor();
      const t = await terminal(vendorId);
      const pay = await pendingQr(t);
      const res = await withOwner(async (db) => {
        await db.query('BEGIN');
        await db.query("SELECT set_config('app.operator_id', $1, true)", [pw().w.ops.a]);
        await db.query("SELECT set_vendor_pos_access($1, 'SELECTED', ARRAY[$2::uuid], $3)", [
          vendorId,
          posA2,
          admin.userId,
        ]);
        let settled = false;
        const pending = pay().finally(() => (settled = true));
        await new Promise((resolve) => setTimeout(resolve, 700));
        expect(settled).toBe(false);
        await db.query('COMMIT');
        return pending;
      });
      expect(code(res)).toEqual(NOT_PENDING);
      expect(await sales(t)).toBe(0);
    });

    it('hors ligne : session ouverte avant le retrait acceptée ; sans habilitation, refusée', async () => {
      const t = await world.terminal();
      const [m1, m2] = await pw().media(2);
      const version = await world.snapshot(t, [m1!, m2!]);
      await select(pw().vendorId, posA2);
      // La vente est nettement postérieure au retrait (horloges de la base et du test).
      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        const [kept] = world.results(
          await world.submit(t, [world.sale(t, m1!, 1000, version, {}, 0)]),
        );
        expect(kept).toMatchObject({ status: 'ACCEPTED' });

        // Session posée à la main pour un vendeur non habilité sur ce point de vente.
        const vendorId = await newVendor();
        await select(vendorId, posA2);
        const sessionId = randomUUID();
        await withOwner(async (db) => {
          await db.query(
            `UPDATE vendor_session SET closed_at = now(), closed_reason = $2
            WHERE device_id = $1 AND closed_at IS NULL`,
            [t.t.deviceId, 'LOGOUT'],
          );
          await asOperator(db, pw().w.ops.a, () =>
            db.query(
              `INSERT INTO vendor_session (id, operator_id, vendor_id, device_id, opened_at, expires_at)
               VALUES ($1, $2, $3, $4, now(), now() + interval '12 hours')`,
              [sessionId, pw().w.ops.a, vendorId, t.t.deviceId],
            ),
          );
        });
        await new Promise((resolve) => setTimeout(resolve, 1500));
        const [refused] = world.results(
          await world.submit(t, [
            world.sale(t, m2!, 1000, version, { vendor_session_id: sessionId }, 0),
          ]),
        );
        expect(refused).toMatchObject({
          reject_reason: 'OFFLINE_NOT_ALLOWED',
          detail: 'VENDOR_SESSION',
        });
      } finally {
        await all(pw().vendorId);
      }
    });
  });
});
