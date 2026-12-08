// Terminaux lus par le superviseur (mission 14h, WP03, ADR-326 ; FR-004, NFR-001, NFR-002). Le `SUPERVISOR` d'un
// rattachement `EVENT` lit la liste et le détail des terminaux de CET événement, rien d'autre : un terminal d'un
// autre événement, d'un autre prestataire ou sans événement est un `404` neutre, et aucune écriture (suspension,
// réactivation, révocation) n'est ouverte (403, statut inchangé en base). Les droits des autres rôles sont
// inchangés. Écritures directes : amorçage seulement (organisateur, événements, terminaux, personnes).
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(60_000);

const REASON = 'Terminal signalé perdu par le commerçant, en recherche.';
const SECRET_FIELDS = [
  'public_key',
  'agreement_public_key',
  'cert_fingerprint',
  'cert_sha256',
  'token',
];

/** Clés d'un objet JSON, récursivement. */
const keysOf = (value: unknown): string[] =>
  value && typeof value === 'object'
    ? Object.entries(value).flatMap(([k, v]) => [k, ...keysOf(v)])
    : [];

describe('Terminaux : lecture par le superviseur de son événement (WP03, ADR-326)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  const ids = {
    organizerA2: randomUUID(),
    eventA2: randomUUID(),
    eventB: randomUUID(),
    devA: randomUUID(),
    devA2: randomUUID(),
    devNone: randomUUID(),
    devB: randomUUID(),
  };
  let supervisorEventA: TestPerson;
  let supervisorBothAndAdmin: TestPerson;
  let supervisorEventB: TestPerson;

  const as = (person: { token: string }) => ({
    get: (path: string) =>
      request(app.getHttpServer()).get(`/v1${path}`).set('Authorization', `Bearer ${person.token}`),
    post: (path: string, body: unknown) =>
      request(app.getHttpServer())
        .post(`/v1${path}`)
        .set('Authorization', `Bearer ${person.token}`)
        .set('Idempotency-Key', randomUUID())
        .send(body as object),
  });
  const statusOf = async (deviceId: string) =>
    (await ownerRows<{ status: string }>('SELECT status FROM device WHERE id = $1', [deviceId]))[0]!
      .status;
  const listed = async (person: { token: string }, query = '') => {
    const res = await as(person).get(`/devices${query}`);
    expect(res.status).toBe(200);
    return (res.body.data as Array<{ device_id: string }>).map((d) => d.device_id).sort();
  };

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      const { rows } = await db.query<{ jurisdiction_id: string }>(
        'SELECT jurisdiction_id FROM event WHERE id = $1',
        [w.ids.eventA],
      );
      const jurisdiction = rows[0]!.jurisdiction_id;
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
         VALUES ($1, 'ORGANIZER', $2, 'Organisateur A2', 'SN')`,
        [ids.organizerA2, w.ops.a],
      );
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone,
                            jurisdiction_id, funds_holder) VALUES
           ($1, $3, $4, 'Événement A2', 'XOF', 'Africa/Dakar', $6, 'ORGANIZER'),
           ($2, $5, $7, 'Événement B', 'XOF', 'Africa/Dakar', $6, 'ORGANIZER')`,
        [
          ids.eventA2,
          ids.eventB,
          w.ops.a,
          ids.organizerA2,
          w.ops.b,
          jurisdiction,
          w.ids.organizerB,
        ],
      );
      const device = (id: string, operatorId: string, eventId: string | null) =>
        db.query(
          `INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial, status)
           VALUES ($1, $2, 'POS', 'CATALOG_POS', $3, $4, 'ACTIVE')`,
          [id, operatorId, eventId, `S-${id.slice(0, 8)}`],
        );
      await device(ids.devA, w.ops.a, w.ids.eventA);
      await device(ids.devA2, w.ops.a, ids.eventA2);
      await device(ids.devNone, w.ops.a, null);
      await device(ids.devB, w.ops.b, ids.eventB);
      supervisorEventA = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: w.ids.eventA }],
      });
      supervisorBothAndAdmin = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [
          { role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: ids.eventA2 },
          { role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: w.ids.organizerA },
        ],
      });
      supervisorEventB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: ids.eventB }],
      });
    });
    app = await createTestApp({ identity: w.idp });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('liste : seulement les terminaux de son événement', async () => {
    expect(await listed(supervisorEventA)).toEqual([ids.devA]);
    expect(await listed(supervisorEventB)).toEqual([ids.devB]);
  });

  it('liste : un filtre sur un autre événement ne montre rien de plus', async () => {
    expect(await listed(supervisorEventA, `?event_id=${ids.eventA2}`)).toEqual([]);
    expect(await listed(supervisorEventA, `?event_id=${w.ids.eventA}`)).toEqual([ids.devA]);
  });

  it('détail : son terminal (sans secret) ; un autre événement, autre prestataire, sans événement : 404', async () => {
    const ok = await as(supervisorEventA).get(`/devices/${ids.devA}`);
    expect(ok.status).toBe(200);
    expect(ok.body.device_id).toBe(ids.devA);
    const keys = keysOf(ok.body);
    for (const secret of SECRET_FIELDS) expect(keys).not.toContain(secret);
    const refused: Record<string, unknown>[] = [];
    for (const id of [ids.devA2, ids.devB, ids.devNone, randomUUID()]) {
      const res = await as(supervisorEventA).get(`/devices/${id}`);
      expect(res.status).toBe(404);
      refused.push(stable(res.body));
    }
    // Même réponse pour l'inexistant et pour l'existant hors périmètre (aucun indice).
    expect(new Set(refused.map((b) => JSON.stringify(b))).size).toBe(1);
  });

  it('écritures : suspend, reactivate, revoke refusés (403), statut inchangé', async () => {
    for (const verb of ['suspend', 'reactivate', 'revoke']) {
      const res = await as(supervisorEventA).post(`/devices/${ids.devA}/${verb}`, {
        reason: REASON,
      });
      expect([verb, res.status, res.body.code]).toEqual([verb, 403, 'FORBIDDEN']);
    }
    expect(await statusOf(ids.devA)).toBe('ACTIVE');
  });

  it('rattachement de portée ORGANIZER seulement (monde de la matrice) : liste vide, détail 404', async () => {
    expect(await listed(w.supervisorA)).toEqual([]);
    expect((await as(w.supervisorA).get(`/devices/${ids.devA}`)).status).toBe(404);
  });

  it('superviseur et ORGANIZER_ADMIN : lit les deux, n’écrit que sur son organisateur', async () => {
    expect(await listed(supervisorBothAndAdmin)).toEqual([ids.devA, ids.devA2].sort());
    // Lecture de l'événement de superviseur : oui. Écriture : non (404 : hors portée d'écriture).
    const denied = await as(supervisorBothAndAdmin).post(`/devices/${ids.devA2}/suspend`, {
      reason: REASON,
    });
    expect(denied.status).toBe(404);
    expect(await statusOf(ids.devA2)).toBe('ACTIVE');
    // Son organisateur : écriture inchangée.
    const ok = await as(supervisorBothAndAdmin).post(`/devices/${ids.devA}/suspend`, {
      reason: REASON,
    });
    expect(ok.status).toBe(200);
    expect(await statusOf(ids.devA)).toBe('SUSPENDED');
    const back = await as(supervisorBothAndAdmin).post(`/devices/${ids.devA}/reactivate`, {
      reason: REASON,
    });
    expect(back.status).toBe(200);
    expect(await statusOf(ids.devA)).toBe('ACTIVE');
  });

  it('non-régression : ORGANIZER_ADMIN garde sa portée, OPERATOR_ADMIN voit tout son prestataire', async () => {
    expect(await listed(w.organizerAdminA)).toEqual([ids.devA]);
    expect(await listed(w.operatorAdminA)).toEqual([ids.devA, ids.devA2, ids.devNone].sort());
  });

  it('un rôle sans droit sur les terminaux (CASHIER) : 403', async () => {
    expect((await as(w.cashierA).get('/devices')).status).toBe(403);
  });
});

/** Problème sans ce qui varie d'une requête à l'autre. */
function stable(body: Record<string, unknown>): Record<string, unknown> {
  const { instance: _i, request_id: _r, ...rest } = body;
  return rest;
}
