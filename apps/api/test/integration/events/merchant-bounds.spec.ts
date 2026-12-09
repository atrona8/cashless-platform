// Intégration : bornes du commerçant sur les lectures déjà ouvertes (mission 14h, WP02, T008 ; NFR-001).
// M1 participe à E1 ; M2 participe à E1 et E2. M1 ne voit ni les ventes ni le relevé de M2, et rien de E2.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, type MediaWorld } from '../../support/media-fixtures';
import { seedSales, type SalesFixture } from '../backoffice/sales-seed';

describe('bornes du commerçant (ventes et relevé)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let fx: SalesFixture;
  let e2: string;
  let admin1: TestPerson;

  beforeAll(async () => {
    w = await createMediaWorld();
    e2 = randomUUID();
    await withOwner(async (db) => {
      fx = await seedSales(db, w, { count: 12, rich: true });
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder)
         SELECT $1, operator_id, organizer_id, 'Événement 2', currency, timezone, jurisdiction_id, funds_holder
           FROM event WHERE id = $2`,
        [e2, w.ids.eventA],
      );
      await db.query(
        `INSERT INTO merchant_participation (operator_id, event_id, merchant_id, link_type, payout_to)
         VALUES ($1, $2, $3, 'INTERNAL', $4)`,
        [w.ops.a, e2, fx.merchants[1], w.ids.organizerA],
      );
      admin1 = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: fx.merchants[0] }],
      });
    });
    app = await createTestApp({ identity: w.idp });
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (path: string) =>
    request(app.getHttpServer()).get(`/v1${path}`).set('Authorization', `Bearer ${admin1.token}`);
  const statement = (event: string, party: string) =>
    get(`/operators/${w.ops.a}/events/${event}/statements/MERCHANT?party_id=${party}`);

  it('listEventSales : seulement les ventes de M1, même avec merchant_id=M2', async () => {
    const own = await get(`/events/${fx.eventId}/sales?limit=200`);
    expect(own.status).toBe(200);
    const rows = own.body.data as { merchant_id: string }[];
    expect(rows.length).toBe(fx.byMerchant[0]);
    expect(rows.every((s) => s.merchant_id === fx.merchants[0])).toBe(true);
    const crossed = await get(
      `/events/${fx.eventId}/sales?limit=200&merchant_id=${fx.merchants[1]}`,
    );
    expect(crossed.status).toBe(200);
    expect(crossed.body.data).toEqual([]);
  });

  it('listEventSales : événement sans participation de M1 : 404', async () => {
    expect((await get(`/events/${e2}/sales`)).status).toBe(404);
  });

  it('getPartyStatement : refusé pour M2, accepté pour M1', async () => {
    const other = await statement(fx.eventId, fx.merchants[1]);
    expect(other.status).toBe(404);
    expect(JSON.stringify(other.body)).not.toContain(fx.merchants[1]);
    const none = await get(`/operators/${w.ops.a}/events/${fx.eventId}/statements/MERCHANT`);
    expect(none.status).toBe(404);
    const own = await statement(fx.eventId, fx.merchants[0]);
    expect(own.status).toBe(200);
  });

  it('getPartyStatement : événement sans participation de M1 : 404', async () => {
    expect((await statement(e2, fx.merchants[0])).status).toBe(404);
  });
});
