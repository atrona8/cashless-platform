// `getOperatorAppLedger` (mission 14f, WP03 ; FR-017, SC-005) : recharges de l'app par moyen et par événement,
// recharges à rembourser, numéro masqué, mode de l'app ; aucun champ personnel de plus.
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, type MediaWorld } from '../../support/media-fixtures';
import { seedConsoleWorld, type WorldIds } from './console-world';

jest.setTimeout(300_000);

describe('grand livre partiel de l’app (getOperatorAppLedger)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let ids: WorldIds;
  let adminB: TestPerson;
  const bearer = (p: TestPerson) => ({ Authorization: `Bearer ${p.token}` });
  const get = (operator: string, p: TestPerson) =>
    request(app.getHttpServer()).get(`/v1/operators/${operator}/app-ledger`).set(bearer(p));

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      ids = await seedConsoleWorld(db, w.ops.a, { label: 'ALPHA' });
      await seedConsoleWorld(db, w.ops.b, { label: 'BRAVO', amountBase: 7 });
      adminB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
      });
    });
    app = await createTestApp({ identity: w.idp });
  });
  afterAll(async () => {
    await app?.close();
  });

  it('par moyen, par événement et à rembourser', async () => {
    const res = await get(w.ops.a, w.operatorAdminA);
    expect(res.status).toBe(200);
    const l = res.body;
    expect(l.customer_app_mode).toBe('NONE');
    expect(l.by_method).toEqual([
      { method: 'CARD', currency: 'XOF', succeeded_amount: 100, count: 1 },
      { method: 'ORANGE_MONEY', currency: 'XOF', succeeded_amount: 500, count: 1 },
      { method: 'WAVE', currency: 'XOF', succeeded_amount: 11699, count: 3 },
    ]);
    const byEvent = Object.fromEntries(
      l.by_event.map((e: { event_id: string }) => [e.event_id, e]),
    );
    expect(Object.keys(byEvent)).toHaveLength(4);
    expect(byEvent[ids.live1]).toMatchObject({
      name: 'ALPHA Dakar Live',
      status: 'LIVE',
      succeeded_amount: 2200,
      pending_amount: 400,
    });
    expect(byEvent[ids.draft]).toMatchObject({ status: 'DRAFT', succeeded_amount: 9999 });
    expect(l.to_refund.count).toBe(2);
    expect(l.to_refund.total).toEqual([
      { currency: 'EUR', amount: 20 },
      { currency: 'XOF', amount: 1500 },
    ]);
    // Les plus récentes d'abord ; le numéro n'existe que masqué ; achat du guichet et anomalie résolue absents.
    expect(l.to_refund.items.map((i: { anomaly_id: string }) => i.anomaly_id)).toEqual([
      ids.anomalyRefund2,
      ids.anomalyRefund1,
    ]);
    expect(l.to_refund.items[1]).toMatchObject({
      method: 'WAVE',
      currency: 'XOF',
      amount: 1500,
      event_id: ids.live1,
      phone_masked: '+221 77 ••• 41 18',
      failure_reason: 'PSP_FAILED',
    });
    expect(l.to_refund.items[0].phone_masked).toBeNull();
  });

  it('aucun champ personnel au-delà du numéro masqué', async () => {
    const res = await get(w.ops.a, w.operatorAdminA);
    expect(res.text).not.toContain(ids.phoneRaw);
    expect(res.text).not.toContain('771234118');
    expect(res.text).not.toContain('Festivalier');
    expect(res.text).not.toContain('customer_id');
    expect(Object.keys(res.body.to_refund.items[0]).sort()).toEqual([
      'amount',
      'anomaly_id',
      'confirmed_at',
      'currency',
      'event_id',
      'failure_reason',
      'method',
      'phone_masked',
      'topup_id',
    ]);
  });

  it('mode : la valeur choisie du prestataire, sinon NONE ; aucune fuite entre prestataires', async () => {
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO config_version (operator_id, scope_type, scope_id, version, valid_from, settings)
         VALUES ($1, 'OPERATOR', $1, 1, now() - interval '1 day', '{"customer_app_mode":"MEDIA_TOPUP"}')`,
        [w.ops.a],
      );
    });
    expect((await get(w.ops.a, w.operatorAdminA)).body.customer_app_mode).toBe('MEDIA_TOPUP');
    const b = await get(w.ops.b, adminB);
    expect(b.status).toBe(200);
    expect(b.body.customer_app_mode).toBe('NONE');
    expect(b.text).not.toContain('ALPHA');
    expect(b.body.to_refund.total).toEqual([
      { currency: 'EUR', amount: 140 },
      { currency: 'XOF', amount: 10500 },
    ]);
  });

  it('rôles et cloisonnement : 403, 404, 401', async () => {
    expect((await get(w.ops.a, w.organizerAdminA)).status).toBe(403);
    expect((await get(w.ops.a, w.platformAdmin)).status).toBe(403);
    expect((await get(w.ops.a, adminB)).status).toBe(404);
    expect(
      (await request(app.getHttpServer()).get(`/v1/operators/${w.ops.a}/app-ledger`)).status,
    ).toBe(401);
  });

  it('au plus 100 lignes à rembourser, le compte réel', async () => {
    await withOwner(async (db) => {
      await db.query('SET session_replication_role = replica');
      await db.query(
        `WITH base AS (SELECT * FROM psp_topup WHERE anomaly_id = $2),
              ledg AS (SELECT ledger_id FROM anomaly WHERE id = $2),
              na AS (INSERT INTO anomaly (id, operator_id, ledger_id, kind, amount, status, created_at)
                     SELECT gen_random_uuid(), $1, (SELECT ledger_id FROM ledg), 'PSP_TOPUP_NOT_CREDITED', 10, 'OPEN',
                            now() - (g || ' minutes')::interval FROM generate_series(1, 120) g RETURNING id)
         INSERT INTO psp_topup (psp_topup_id, operator_id, ledger_id, event_id, wallet_id, psp_configuration_id, method,
                provider, amount, currency, status, provider_payment_ref, expires_at, requested_by_kind, customer_id,
                failure_reason, anomaly_id)
         SELECT gen_random_uuid(), $1, b.ledger_id, b.event_id, b.wallet_id, b.psp_configuration_id, 'WAVE', 'WAVE', 10,
                'XOF', 'FAILED', 'r-' || na.id, now() + interval '1 day', 'CUSTOMER', gen_random_uuid(), 'PSP_FAILED', na.id
           FROM na, base b`,
        [w.ops.a, ids.anomalyRefund1],
      );
      await db.query('RESET session_replication_role');
    });
    const l = (await get(w.ops.a, w.operatorAdminA)).body;
    expect(l.to_refund.count).toBe(122);
    expect(l.to_refund.items).toHaveLength(100);
    expect(l.to_refund.total).toEqual([
      { currency: 'EUR', amount: 20 },
      { currency: 'XOF', amount: 1500 + 1200 },
    ]);
  });
});
