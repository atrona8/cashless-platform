// Vendeurs bloqués d'un événement (mission 14h, WP03 ; `listEventBlockedVendors`, FR-005, NFR-001, NFR-002).
// Le `SUPERVISOR` d'un rattachement `EVENT` et l'`OPERATOR_ADMIN` du prestataire lisent les vendeurs bloqués des
// commerçants qui participent à l'événement, sans déblocage. Hors périmètre : `404` neutre ; `MERCHANT_ADMIN` : 403.
// Écritures directes : amorçage seulement (commerçants, vendeurs par `create_vendor`, blocage et ligne d'audit
// `VENDOR_LOCKED` posés comme le fait le processus `vendor-pin` : object_type `vendor`, object_id du vendeur).
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, testPinDigester } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';
import { seedPos, seedVendor } from './vendor-fixtures';

jest.setTimeout(60_000);

const FORBIDDEN_KEYS = ['pin', 'pin_hash', 'hash', 'failed_attempts', 'locked_at', 'locked'];

const keysOf = (value: unknown): string[] =>
  value && typeof value === 'object'
    ? Object.entries(value).flatMap(([k, v]) => [k, ...keysOf(v)])
    : [];

describe('Vendeurs bloqués d’un événement (WP03)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let eventA2: string;
  let merchantIn: string; // participe à l'événement A
  let merchantOut: string; // ne participe pas à l'événement A
  let vendorLocked: string; // bloqué, avec audit
  let vendorLockedNoAudit: string; // bloqué, sans ligne d'audit
  let vendorOtherMerchant: string; // bloqué, commerçant non participant
  let vendorActive: string;
  let supervisorA: TestPerson;
  let supervisorA2: TestPerson;
  let merchantAdmin: TestPerson;
  let supervisorB: TestPerson;
  let operatorAdminB: TestPerson;

  const as = (person: { token: string }) => ({
    get: (path: string) =>
      request(app.getHttpServer()).get(`/v1${path}`).set('Authorization', `Bearer ${person.token}`),
  });
  const blocked = (person: { token: string }, event: string, query = '') =>
    as(person).get(`/events/${event}/blocked-vendors${query}`);

  beforeAll(async () => {
    w = await createMediaWorld();
    const pinHash = await testPinDigester().hash('135790');
    await withOwner(async (db) => {
      const jurisdiction = (
        await db.query<{ jurisdiction_id: string }>(
          'SELECT jurisdiction_id FROM event WHERE id = $1',
          [w.ids.eventA],
        )
      ).rows[0]!.jurisdiction_id;
      eventA2 = randomUUID();
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone,
                            jurisdiction_id, funds_holder)
         VALUES ($1, $2, $3, 'Événement A2', 'XOF', 'Africa/Dakar', $4, 'ORGANIZER')`,
        [eventA2, w.ops.a, w.ids.organizerA, jurisdiction],
      );
      merchantIn = (
        await seedPos(db, { operatorId: w.ops.a, eventId: w.ids.eventA, name: 'Commerçant IN' })
      ).merchantId;
      merchantOut = (
        await seedPos(db, { operatorId: w.ops.a, eventId: eventA2, name: 'Commerçant OUT' })
      ).merchantId;
      const actorId = w.operatorAdminA.userId;
      const vendor = (merchantId: string, displayName: string) =>
        seedVendor(db, { operatorId: w.ops.a, merchantId, actorId, displayName, pinHash });
      vendorLocked = await vendor(merchantIn, 'Awa');
      vendorLockedNoAudit = await vendor(merchantIn, 'Binta');
      vendorActive = await vendor(merchantIn, 'Cheikh');
      vendorOtherMerchant = await vendor(merchantOut, 'Demba');
      for (const id of [vendorLocked, vendorLockedNoAudit, vendorOtherMerchant])
        await db.query(
          'UPDATE vendor SET locked_at = clock_timestamp(), failed_attempts = 5 WHERE id = $1',
          [id],
        );
      // Deux lignes `VENDOR_LOCKED` pour le même vendeur : la plus récente fait foi.
      for (const id of [vendorLocked, vendorLocked, vendorOtherMerchant])
        await db.query(
          `INSERT INTO audit_log (operator_id, action, object_type, object_id, origin)
           VALUES ($1, 'VENDOR_LOCKED', 'vendor', $2, 'device:test')`,
          [w.ops.a, id],
        );
      supervisorA = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: w.ids.eventA }],
      });
      supervisorA2 = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: eventA2 }],
      });
      merchantAdmin = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: merchantIn }],
      });
      operatorAdminB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
      });
      supervisorB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'SUPERVISOR', scopeType: 'ORGANIZER', scopeId: w.ids.organizerB }],
      });
    });
    app = await createTestApp({ identity: w.idp, vendorPin: true });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('FR-005 : le superviseur voit les vendeurs bloqués des commerçants de son événement (nom, commerçant, heure)', async () => {
    const res = await blocked(supervisorA, w.ids.eventA);
    expect(res.status).toBe(200);
    expect(contractViolations('BlockedVendorPage', res.body)).toEqual([]);
    const data = res.body.data as Array<Record<string, unknown>>;
    expect(data.map((v) => v.vendor_id)).toEqual([vendorLocked, vendorLockedNoAudit]);
    expect(data[0]).toMatchObject({
      display_name: 'Awa',
      merchant_id: merchantIn,
      merchant_name: 'Commerçant IN',
    });
    const [last] = await ownerRows<{ at: Date }>(
      `SELECT max(occurred_at) AS at FROM audit_log
        WHERE action = 'VENDOR_LOCKED' AND object_type = 'vendor' AND object_id = $1`,
      [vendorLocked],
    );
    expect(data[0]!.locked_since).toBe(last!.at.toISOString());
    expect(res.body).toMatchObject({ has_more: false, next_cursor: null });
  });

  it('aucune ligne d’audit : locked_since est null', async () => {
    const res = await blocked(supervisorA, w.ids.eventA);
    const entry = (res.body.data as Array<Record<string, unknown>>).find(
      (v) => v.vendor_id === vendorLockedNoAudit,
    );
    expect(entry!.locked_since).toBeNull();
  });

  it('exclut le vendeur actif et celui d’un commerçant non participant', async () => {
    const ids = (
      (await blocked(supervisorA, w.ids.eventA)).body.data as Array<{ vendor_id: string }>
    ).map((v) => v.vendor_id);
    expect(ids).not.toContain(vendorActive);
    expect(ids).not.toContain(vendorOtherMerchant);
    const other = await blocked(supervisorA2, eventA2);
    expect((other.body.data as Array<{ vendor_id: string }>).map((v) => v.vendor_id)).toEqual([
      vendorOtherMerchant,
    ]);
  });

  it('l’OPERATOR_ADMIN du prestataire lit tout événement du prestataire', async () => {
    const res = await blocked(w.operatorAdminA, w.ids.eventA);
    expect(res.status).toBe(200);
    expect((res.body.data as unknown[]).length).toBe(2);
    expect((await blocked(w.operatorAdminA, eventA2)).status).toBe(200);
  });

  it('NFR-002 : aucune clé PIN, empreinte, compteur ni heure de blocage de la base', async () => {
    const res = await blocked(supervisorA, w.ids.eventA);
    const keys = keysOf(res.body);
    for (const forbidden of FORBIDDEN_KEYS) expect(keys).not.toContain(forbidden);
    expect(res.text).not.toContain('$argon2');
  });

  it('NFR-001 : hors périmètre, 404 neutre (autre événement, autre prestataire, inconnu)', async () => {
    const bodies: string[] = [];
    for (const [who, event] of [
      [supervisorA, eventA2], // autre événement du même prestataire
      [supervisorB, w.ids.eventA], // personnel de B sur l'événement de A
      [supervisorA, randomUUID()], // inconnu
      [operatorAdminB, w.ids.eventA],
    ] as const) {
      const res = await blocked(who, event);
      expect(res.status).toBe(404);
      const { instance: _i, request_id: _r, ...rest } = res.body as Record<string, unknown>;
      bodies.push(JSON.stringify(rest));
    }
    expect(new Set(bodies).size).toBe(1);
  });

  it('un superviseur d’organisateur (portée englobante) n’est pas rattaché à l’événement : 404', async () => {
    expect((await blocked(w.supervisorA, w.ids.eventA)).status).toBe(404);
  });

  it('rôles refusés : MERCHANT_ADMIN, CASHIER, ORGANIZER_ADMIN : 403', async () => {
    for (const who of [merchantAdmin, w.cashierA, w.organizerAdminA])
      expect((await blocked(who, w.ids.eventA)).status).toBe(403);
  });

  it('pagination : limit 1 puis curseur ; curseur mal formé : 422 ; limit hors bornes : 400', async () => {
    const first = await blocked(supervisorA, w.ids.eventA, '?limit=1');
    expect(first.status).toBe(200);
    expect(first.body.has_more).toBe(true);
    expect((first.body.data as Array<{ vendor_id: string }>)[0]!.vendor_id).toBe(vendorLocked);
    const second = await blocked(
      supervisorA,
      w.ids.eventA,
      `?limit=1&cursor=${encodeURIComponent(first.body.next_cursor as string)}`,
    );
    expect((second.body.data as Array<{ vendor_id: string }>).map((v) => v.vendor_id)).toEqual([
      vendorLockedNoAudit,
    ]);
    expect(second.body.has_more).toBe(false);
    const bad = await blocked(supervisorA, w.ids.eventA, '?cursor=pas-un-curseur');
    expect([bad.status, bad.body.code]).toEqual([422, 'VALIDATION_FAILED']);
    expect((await blocked(supervisorA, w.ids.eventA, '?limit=0')).status).toBe(400);
  });
});
