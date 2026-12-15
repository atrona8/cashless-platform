// Intégration : `listMerchantEvents` (mission 14h, WP02 ; FR-001, NFR-001, NFR-003). Un commerçant qui participe à
// 2 événements sur 3 voit exactement ces 2 ; hors portée, autre prestataire ou inconnu : 404 identique ; pagination
// sans doublon ni perte ; rôles non déclarés : 403.
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, type MediaWorld } from '../../support/media-fixtures';

const latency = process.env.SKIP_LATENCY ? it.skip : it;

describe('événements du commerçant (listMerchantEvents)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let merchant1: string; // participe à E1 et E2
  let merchant2: string; // participe à E3 seulement
  let lonely: string; // aucune participation
  let merchantB: string; // autre prestataire
  let events: { e1: string; e2: string; e3: string };
  let admin1: TestPerson;
  let adminLonely: TestPerson;
  let adminB: TestPerson;

  beforeAll(async () => {
    w = await createMediaWorld();
    merchant1 = randomUUID();
    merchant2 = randomUUID();
    lonely = randomUUID();
    merchantB = randomUUID();
    events = { e1: randomUUID(), e2: randomUUID(), e3: randomUUID() };
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, parent_id) VALUES
           ($1, 'MERCHANT', $5, 'Commerçant 1', $7), ($2, 'MERCHANT', $5, 'Commerçant 2', $7),
           ($3, 'MERCHANT', $5, 'Commerçant isolé', $7), ($4, 'MERCHANT', $6, 'Commerçant de B', $8)`,
        [
          merchant1,
          merchant2,
          lonely,
          merchantB,
          w.ops.a,
          w.ops.b,
          w.ids.organizerA,
          w.ids.organizerB,
        ],
      );
      const insertEvent = (id: string, name: string, startsAt: string | null, status: string) =>
        db.query(
          `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder, starts_at, ends_at, status)
           SELECT $1, operator_id, organizer_id, $2, currency, 'Africa/Abidjan', jurisdiction_id, funds_holder,
                  $3::timestamptz, $3::timestamptz + interval '2 days', $4::event_status
             FROM event WHERE id = $5`,
          [id, name, startsAt, status, w.ids.eventA],
        );
      await insertEvent(events.e1, 'Festival 1', '2026-07-01T10:00:00Z', 'DRAFT');
      await insertEvent(events.e2, 'Festival 2', null, 'DRAFT');
      await insertEvent(events.e3, 'Festival 3', '2026-08-01T10:00:00Z', 'DRAFT');
      const join = (eventId: string, merchantId: string) =>
        db.query(
          `INSERT INTO merchant_participation (operator_id, event_id, merchant_id, link_type, payout_to)
           VALUES ($1, $2, $3, 'INTERNAL', $4)`,
          [w.ops.a, eventId, merchantId, w.ids.organizerA],
        );
      await join(events.e1, merchant1);
      await join(events.e2, merchant1);
      await join(events.e3, merchant2);
      const person = (
        operatorId: string,
        roles: Parameters<typeof w.idp.createPerson>[1]['roles'],
      ) => w.idp.createPerson(db, { operatorId, roles });
      admin1 = await person(w.ops.a, [
        { role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: merchant1 },
      ]);
      adminLonely = await person(w.ops.a, [
        { role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: lonely },
      ]);
      adminB = await person(w.ops.b, [
        { role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: merchantB },
      ]);
    });
    app = await createTestApp({ identity: w.idp });
  });

  afterAll(async () => {
    await app.close();
  });

  const list = (person: TestPerson, merchant: string, query = '') =>
    request(app.getHttpServer())
      .get(`/v1/merchants/${merchant}/events${query}`)
      .set('Authorization', `Bearer ${person.token}`);

  it('rend exactement les événements où le commerçant participe', async () => {
    const res = await list(admin1, merchant1);
    expect(res.status).toBe(200);
    expect(contractViolations('MerchantEventPage', res.body)).toEqual([]);
    const data = res.body.data as Record<string, unknown>[];
    expect(data.map((e) => e.event_id)).toEqual([events.e1, events.e2]); // E1 daté d'abord, E2 sans date en dernier
    expect(data[0]).toMatchObject({
      event_id: events.e1,
      name: 'Festival 1',
      status: 'DRAFT',
      starts_at: '2026-07-01T10:00:00.000Z',
      ends_at: '2026-07-03T10:00:00.000Z',
      timezone: 'Africa/Abidjan',
    });
    expect(typeof data[0]!.participation_id).toBe('string');
    expect(data[1]).toMatchObject({ starts_at: null, ends_at: null });
    expect(Object.keys(data[0]!).sort()).toEqual(
      ['ends_at', 'event_id', 'name', 'participation_id', 'starts_at', 'status', 'timezone'].sort(),
    );
    expect(res.body.has_more).toBe(false);
    expect(JSON.stringify(res.body)).not.toContain(events.e3);
  });

  it('filtre par statut', async () => {
    const live = await list(admin1, merchant1, '?status=LIVE');
    expect(live.status).toBe(200);
    expect(live.body.data).toEqual([]);
    const draft = await list(admin1, merchant1, '?status=DRAFT');
    expect((draft.body.data as unknown[]).length).toBe(2);
    expect((await list(admin1, merchant1, '?status=NOPE')).status).toBe(400);
  });

  it("d'un autre commerçant, d'un autre prestataire, inconnu ou mal formé : même 404", async () => {
    const other = await list(admin1, merchant2);
    const foreign = await list(admin1, merchantB);
    const unknown = await list(admin1, randomUUID());
    expect(other.status).toBe(404);
    expect(foreign.status).toBe(404);
    expect(unknown.status).toBe(404);
    const same = (body: Record<string, unknown>) => ({ ...body, instance: undefined });
    expect(same(other.body)).toEqual(same(unknown.body));
    expect(same(foreign.body)).toEqual(same(unknown.body));
    // Personne d'un autre prestataire sur un commerçant de A.
    const crossed = await list(adminB, merchant1);
    expect(crossed.status).toBe(404);
    expect(same(crossed.body)).toEqual(same(unknown.body));
  });

  it('commerçant sans participation : liste vide', async () => {
    const res = await list(adminLonely, lonely);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ data: [], has_more: false });
  });

  it('pagine sans doublon ni perte ; curseur forgé : 422', async () => {
    const first = await list(admin1, merchant1, '?limit=1');
    expect(first.status).toBe(200);
    expect(first.body.has_more).toBe(true);
    expect(first.body.next_cursor).toEqual(expect.any(String));
    const second = await list(
      admin1,
      merchant1,
      `?limit=1&cursor=${encodeURIComponent(first.body.next_cursor as string)}`,
    );
    expect(second.status).toBe(200);
    expect(second.body.has_more).toBe(false);
    const ids = [...first.body.data, ...second.body.data].map(
      (e: { event_id: string }) => e.event_id,
    );
    expect(ids).toEqual([events.e1, events.e2]);
    const forged = await list(admin1, merchant1, '?cursor=pas-un-curseur');
    expect(forged.status).toBe(422);
    expect((forged.body as { code?: string }).code).toBe('VALIDATION_FAILED');
  });

  it('refuse un OPERATOR_ADMIN et un SUPERVISOR (403)', async () => {
    expect((await list(w.operatorAdminA, merchant1)).status).toBe(403);
    expect((await list(w.supervisorA, merchant1)).status).toBe(403);
    expect((await list(w.organizerAdminA, merchant1)).status).toBe(403);
  });

  it('refuse sans jeton (401)', async () => {
    const res = await request(app.getHttpServer()).get(`/v1/merchants/${merchant1}/events`);
    expect(res.status).toBe(401);
  });

  latency('p95 sur 20 appels sous 300 ms', async () => {
    const times: number[] = [];
    for (let i = 0; i < 20; i++) {
      const t = performance.now();
      const res = await list(admin1, merchant1);
      times.push(performance.now() - t);
      expect(res.status).toBe(200);
    }
    times.sort((a, b) => a - b);
    expect(times[Math.ceil(times.length * 0.95) - 1]!).toBeLessThan(300);
  });
});
