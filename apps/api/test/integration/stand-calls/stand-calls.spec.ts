// Appels des stands (mission 14i, lot WP03 ; spec US1, FR-001 à FR-006, NFR-001, C-006 ; ADR-328).
// Terminaux de test enrôlés par les fonctions de la base, requêtes HTTPS signées (trois preuves, identité réelle) ;
// personnel servi par l'application en clair. Écritures directes en base (amorçage, signalées) : événements, terminaux
// et appels hors de la portée des routes (événement CLOSED), noms des personnes, recul de `closed_at` (10 min).
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { FakeDeviceCa } from '../../../src/device-ca/fake-device-ca';
import { DeviceTokenService } from '../../../src/device-tokens/device-token.service';
import { createTestApp, startHttpsApp, type HttpsTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, goLive, ownerRows, type MediaWorld } from '../../support/media-fixtures';
import { TestTerminal, type TerminalResponse } from '../../support/test-terminal';
import { seedPos, type SeededPos } from '../vendors/vendor-fixtures';

jest.setTimeout(120_000);

/** Problème sans ce qui varie d'une requête à l'autre. */
const stable = (body: Record<string, unknown>) => {
  const { instance: _i, request_id: _r, ...rest } = body;
  return rest;
};

describe('Appels des stands (WP03)', () => {
  let w: MediaWorld;
  let api: HttpsTestApp;
  let app: INestApplication;
  let ca: FakeDeviceCa;
  let tokens: DeviceTokenService;
  let posA: SeededPos;
  let supervisor: TestPerson;
  let supervisor2: TestPerson;
  let supervisorB: TestPerson;
  const ids = {
    eventDraft: randomUUID(),
    eventClosed: randomUUID(),
    eventB: randomUUID(),
    devClosed: randomUUID(),
    posClosed: randomUUID(),
  };

  const enrolled = async (options: { posId?: string | null } = {}): Promise<TestTerminal> => {
    const t = await withOwner((db) =>
      new TestTerminal().enroll(db, {
        operatorId: w.ops.a,
        eventId: w.ids.eventA,
        posId: options.posId === undefined ? posA.posId : options.posId,
        mode: 'CATALOG_POS',
        ca,
      }),
    );
    await t.issueToken(tokens);
    return t;
  };
  const term = (
    t: TestTerminal,
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
    key: string | null = randomUUID(),
  ): Promise<TerminalResponse> =>
    t.request(api.baseUrl, api.tls.serverCaPem, {
      method,
      path,
      body,
      ...(key && method === 'POST' ? { idempotencyKey: key } : {}),
    });
  const call = (t: TestTerminal, body: unknown = { reason: 'CASH' }, key?: string) =>
    term(t, 'POST', '/device/stand-calls', body, key);
  const current = (t: TestTerminal) => term(t, 'GET', '/device/stand-calls/current');
  const cancel = (t: TestTerminal) => term(t, 'POST', '/device/stand-calls/current/cancel');

  const as = (person: { token: string }) => ({
    get: (path: string) =>
      request(app.getHttpServer()).get(`/v1${path}`).set('Authorization', `Bearer ${person.token}`),
    post: (path: string, body?: unknown) =>
      request(app.getHttpServer())
        .post(`/v1${path}`)
        .set('Authorization', `Bearer ${person.token}`)
        .set('Idempotency-Key', randomUUID())
        .send((body ?? {}) as object),
  });

  const rowOf = async (callId: string) =>
    (
      await ownerRows<{
        status: string;
        taken_by: string | null;
        closed_by: string | null;
        outcome: string | null;
        device_id: string;
        pos_id: string;
        event_id: string;
        operator_id: string;
      }>(
        `SELECT status, taken_by, closed_by, outcome, device_id, pos_id, event_id, operator_id
           FROM stand_call WHERE id = $1`,
        [callId],
      )
    )[0]!;
  const auditOf = (callId: string) =>
    ownerRows<{ action: string; actor_id: string | null; origin: string }>(
      `SELECT action, actor_id, origin FROM audit_log WHERE object_id = $1 ORDER BY seq`,
      [callId],
    );
  /** Appel de l'événement A amorcé directement (terminal frais), puis pris par `taker` si demandé. */
  const seeded = async (taker?: TestPerson): Promise<{ t: TestTerminal; callId: string }> => {
    const t = await enrolled();
    const res = await call(t);
    expect(res.status).toBe(201);
    const callId = res.body.call_id as string;
    if (taker) expect((await as(taker).post(`/stand-calls/${callId}/take`)).status).toBe(200);
    return { t, callId };
  };

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      await goLive(db, w.ops.a, w.ids.eventA, w.operatorAdminA.userId);
      posA = await seedPos(db, { operatorId: w.ops.a, eventId: w.ids.eventA, name: 'Stand A' });
      const { rows } = await db.query<{ jurisdiction_id: string }>(
        'SELECT jurisdiction_id FROM event WHERE id = $1',
        [w.ids.eventA],
      );
      const jurisdiction = rows[0]!.jurisdiction_id;
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder)
         VALUES ($1, $3, $4, 'Événement brouillon', 'XOF', 'Africa/Dakar', $6, 'ORGANIZER'),
                ($2, $3, $4, 'Événement clos', 'XOF', 'Africa/Dakar', $6, 'ORGANIZER'),
                ($5, $7, $8, 'Événement B', 'XOF', 'Africa/Dakar', $6, 'ORGANIZER')`,
        [
          ids.eventDraft,
          ids.eventClosed,
          w.ops.a,
          w.ids.organizerA,
          ids.eventB,
          jurisdiction,
          w.ops.b,
          w.ids.organizerB,
        ],
      );
      supervisor = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: w.ids.eventA }],
      });
      supervisor2 = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [
          { role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: w.ids.eventA },
          { role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: ids.eventClosed },
        ],
      });
      supervisorB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: ids.eventB }],
      });
      await db.query(`UPDATE app_user SET display_name = 'Awa Superviseur' WHERE id = $1`, [
        supervisor.userId,
      ]);
      await db.query(`UPDATE app_user SET display_name = 'Moussa Second' WHERE id = $1`, [
        supervisor2.userId,
      ]);
      // Terminal, point de vente et appel de l'événement clos (amorçage direct).
      const pos = await seedPos(db, {
        operatorId: w.ops.a,
        eventId: ids.eventClosed,
        name: 'Stand clos',
      });
      await db.query(
        `INSERT INTO device (id, operator_id, kind, app_mode, event_id, pos_id, serial, status)
         VALUES ($1, $2, 'POS', 'CATALOG_POS', $3, $4, $5, 'ACTIVE')`,
        [ids.devClosed, w.ops.a, ids.eventClosed, pos.posId, `S-${ids.devClosed.slice(0, 8)}`],
      );
      // Amorçage : statut posé directement (garde de transition et déclencheurs de redevance coupés).
      await db.query('SET session_replication_role = replica');
      await db.query(`UPDATE event SET status = 'CLOSED' WHERE id = $1`, [ids.eventClosed]);
      await db.query('RESET session_replication_role');
    });
    api = await startHttpsApp(undefined, { identity: w.idp });
    app = await createTestApp({ identity: w.idp });
    ca = await FakeDeviceCa.fromFiles({
      certFile: api.tls.deviceCaCertFile,
      keyFile: api.tls.deviceCaFakeKeyFile,
    });
    tokens = api.app.get(DeviceTokenService, { strict: false });
  });

  afterAll(async () => {
    await app?.close();
    await api?.close();
  });

  // ------------------------------------------------------------------ Terminal

  it('FR-001 : le terminal appelle, 201 ; terminal, point de vente et événement viennent de la base', async () => {
    const t = await enrolled();
    const res = await call(t, { reason: 'WRISTBAND_REFUSED', note: 'Bracelet refusé' });
    expect(res.status).toBe(201);
    expect(contractViolations('StandCallDeviceView', res.body)).toEqual([]);
    expect(res.body).toMatchObject({
      status: 'OPEN',
      reason: 'WRISTBAND_REFUSED',
      taken_at: null,
      taken_by_name: null,
      closed_at: null,
      outcome: null,
    });
    const row = await rowOf(res.body.call_id as string);
    expect(row).toMatchObject({
      status: 'OPEN',
      device_id: t.deviceId,
      pos_id: posA.posId,
      event_id: w.ids.eventA,
      operator_id: w.ops.a,
    });
    // La vue du terminal n'expose ni identifiant de personne, ni autre terminal, ni numéro de série.
    expect(Object.keys(res.body).sort()).toEqual(
      [
        'call_id',
        'closed_at',
        'created_at',
        'outcome',
        'reason',
        'status',
        'taken_at',
        'taken_by_name',
      ].sort(),
    );
  });

  it('corps strict : identifiant de terminal fourni, raison inconnue, note trop longue : 422, rien écrit', async () => {
    const t = await enrolled();
    const bodies = [
      { reason: 'CASH', device_id: randomUUID() },
      { reason: 'CASH', operator_id: w.ops.b },
      { reason: 'BOGUS' },
      {},
      { reason: 'CASH', note: 'x'.repeat(141) },
    ];
    for (const body of bodies) expect([body, (await call(t, body)).status]).toEqual([body, 422]);
    expect((await current(t)).status).toBe(404);
  });

  it('un seul appel ouvert par terminal : le deuxième est refusé (409), un autre terminal peut appeler', async () => {
    const t = await enrolled();
    expect((await call(t)).status).toBe(201);
    const second = await call(t);
    expect([second.status, second.body.code]).toEqual([409, 'CONFLICT_STATE']);
    const other = await enrolled();
    expect((await call(other)).status).toBe(201);
    expect(
      await ownerRows(`SELECT 1 FROM stand_call WHERE device_id = $1`, [t.deviceId]),
    ).toHaveLength(1);
  });

  it('terminal sans point de vente, ou événement non en cours : 422', async () => {
    const noPos = await enrolled({ posId: null });
    expect((await call(noPos)).status).toBe(422);
    await withOwner((db) =>
      db.query(`UPDATE device SET event_id = $2 WHERE id = $1`, [noPos.deviceId, ids.eventDraft]),
    );
    await withOwner((db) =>
      db.query(`UPDATE device SET pos_id = $2 WHERE id = $1`, [noPos.deviceId, posA.posId]),
    );
    const draft = await call(noPos);
    expect([draft.status, draft.body.code]).toEqual([422, 'VALIDATION_FAILED']);
    expect(
      await ownerRows(`SELECT 1 FROM stand_call WHERE device_id = $1`, [noPos.deviceId]),
    ).toHaveLength(0);
  });

  it('idempotence : la même clé rejouée ne crée rien de plus (409, jamais un second appel)', async () => {
    const t = await enrolled();
    const key = randomUUID();
    const first = await call(t, { reason: 'TERMINAL' }, key);
    expect(first.status).toBe(201);
    const replay = await call(t, { reason: 'TERMINAL' }, key);
    expect(replay.status).toBe(409);
    expect(
      await ownerRows(`SELECT 1 FROM stand_call WHERE device_id = $1`, [t.deviceId]),
    ).toHaveLength(1);
  });

  it('current : son propre appel seulement ; annulation : clos, acteur nul, origine terminal, audit', async () => {
    const t = await enrolled();
    const other = await enrolled();
    expect((await current(t)).status).toBe(404);
    const made = await call(t, { reason: 'CANCELLATION' });
    const callId = made.body.call_id as string;
    const cur = await current(t);
    expect(cur.status).toBe(200);
    expect(cur.body.call_id).toBe(callId);
    expect(contractViolations('StandCallDeviceView', cur.body)).toEqual([]);
    expect((await current(other)).status).toBe(404);
    const cancelled = await cancel(t);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body).toMatchObject({ status: 'CLOSED', outcome: 'CANCELLED_BY_STAND' });
    expect(await rowOf(callId)).toMatchObject({ status: 'CLOSED', closed_by: null });
    expect(await auditOf(callId)).toEqual([
      { action: 'STAND_CALL_CANCELLED', actor_id: null, origin: `device:${t.deviceId}` },
    ]);
    // Un appel clos depuis moins de 10 minutes est rendu (« clos »), au-delà 404 ; l'annulation n'a plus d'appel.
    const still = await current(t);
    expect(still.status).toBe(200);
    expect(still.body.status).toBe('CLOSED');
    expect((await cancel(t)).status).toBe(404);
    await withOwner((db) =>
      db.query(`UPDATE stand_call SET closed_at = now() - interval '11 minutes' WHERE id = $1`, [
        callId,
      ]),
    );
    expect((await current(t)).status).toBe(404);
    // Un terminal peut rappeler une fois l'appel clos.
    expect((await call(t)).status).toBe(201);
  });

  it('annulation d’un appel déjà pris : permise (clos, annulé par le stand)', async () => {
    const { t, callId } = await seeded(supervisor);
    const res = await cancel(t);
    expect(res.status).toBe(200);
    expect(await rowOf(callId)).toMatchObject({ status: 'CLOSED', outcome: 'CANCELLED_BY_STAND' });
  });

  // ------------------------------------------------------------------ Lectures du personnel

  it('lecture : superviseur, administrateur de l’organisateur et du prestataire ; page conforme, tri OPEN d’abord', async () => {
    const closedOne = await seeded(supervisor);
    expect(
      (await as(supervisor).post(`/stand-calls/${closedOne.callId}/close`, { outcome: 'RESOLVED' }))
        .status,
    ).toBe(200);
    const taken = await seeded(supervisor);
    const open = await seeded();
    for (const person of [supervisor, w.organizerAdminA, w.operatorAdminA]) {
      const res = await as(person).get(`/events/${w.ids.eventA}/stand-calls?limit=200`);
      expect(res.status).toBe(200);
      expect(contractViolations('StandCallPage', res.body)).toEqual([]);
      const order = (res.body.data as Array<{ call_id: string; status: string }>).map((c) => c);
      const statuses = order.map((c) => c.status);
      expect([...statuses].sort((a, b) => rank(a) - rank(b))).toEqual(statuses);
      const idsListed = order.map((c) => c.call_id);
      expect(idsListed).toEqual(
        expect.arrayContaining([open.callId, taken.callId, closedOne.callId]),
      );
    }
    const filtered = await as(supervisor).get(`/events/${w.ids.eventA}/stand-calls?status=TAKEN`);
    expect(filtered.status).toBe(200);
    for (const c of filtered.body.data as Array<{ status: string }>) expect(c.status).toBe('TAKEN');
    expect(
      (await as(supervisor).get(`/events/${w.ids.eventA}/stand-calls?status=BOGUS`)).status,
    ).toBe(422);
    const detail = await as(supervisor).get(`/stand-calls/${taken.callId}`);
    expect(detail.status).toBe(200);
    expect(contractViolations('StandCall', detail.body)).toEqual([]);
    expect(detail.body).toMatchObject({
      status: 'TAKEN',
      taken_by: supervisor.userId,
      taken_by_name: 'Awa Superviseur',
      pos_name: expect.any(String),
    });
    expect(detail.body).not.toHaveProperty('operator_id');
  });

  it('pagination : has_more et curseur, plus petit lot d’abord', async () => {
    const first = await as(supervisor).get(`/events/${w.ids.eventA}/stand-calls?limit=1`);
    expect(first.status).toBe(200);
    expect(first.body.data).toHaveLength(1);
    expect(first.body.has_more).toBe(true);
    const next = await as(supervisor).get(
      `/events/${w.ids.eventA}/stand-calls?limit=1&cursor=${first.body.next_cursor as string}`,
    );
    expect(next.status).toBe(200);
    expect(next.body.data[0].call_id).not.toBe(first.body.data[0].call_id);
  });

  it('NFR-001 : hors périmètre, 404 identique (autre prestataire, autre événement, portée ORGANIZER seule, inconnu)', async () => {
    const { callId } = await seeded();
    const refused: Record<string, unknown>[] = [];
    for (const [person, path] of [
      [supervisorB, `/stand-calls/${callId}`],
      [supervisorB, `/events/${w.ids.eventA}/stand-calls`],
      [w.supervisorA, `/stand-calls/${callId}`],
      [w.supervisorA, `/events/${w.ids.eventA}/stand-calls`],
      [supervisor, `/events/${ids.eventDraft}/stand-calls`],
      [supervisor, `/stand-calls/${randomUUID()}`],
    ] as const) {
      const res = await as(person).get(path);
      expect([path, res.status]).toEqual([path, 404]);
      refused.push(stable(res.body));
    }
    expect(new Set(refused.map((b) => JSON.stringify(b))).size).toBe(1);
    expect((await as(w.cashierA).get(`/events/${w.ids.eventA}/stand-calls`)).status).toBe(403);
    expect((await as(w.platformAdmin).get(`/stand-calls/${callId}`)).status).toBe(403);
  });

  // ------------------------------------------------------------------ Prendre et clore

  it('FR-003 : prendre → TAKEN ; deuxième superviseur : 409 « Pris par … à HH:MM » ; audit', async () => {
    const { callId } = await seeded();
    const res = await as(supervisor).post(`/stand-calls/${callId}/take`);
    expect(res.status).toBe(200);
    expect(contractViolations('StandCall', res.body)).toEqual([]);
    expect(res.body).toMatchObject({ status: 'TAKEN', taken_by_name: 'Awa Superviseur' });
    const second = await as(supervisor2).post(`/stand-calls/${callId}/take`);
    expect([second.status, second.body.code]).toEqual([409, 'CONFLICT_STATE']);
    expect(second.body.detail).toMatch(/^Pris par Awa Superviseur à \d{2}:\d{2}$/);
    expect(await rowOf(callId)).toMatchObject({ status: 'TAKEN', taken_by: supervisor.userId });
    expect(await auditOf(callId)).toEqual([
      { action: 'STAND_CALL_TAKEN', actor_id: supervisor.userId, origin: expect.any(String) },
    ]);
  });

  it('prendre : seul le SUPERVISOR de l’événement ; les autres rôles 403, hors périmètre 404, rien écrit', async () => {
    const { callId } = await seeded();
    for (const person of [w.operatorAdminA, w.organizerAdminA, w.cashierA]) {
      const res = await as(person).post(`/stand-calls/${callId}/take`);
      expect(res.status).toBe(403);
    }
    expect((await as(supervisorB).post(`/stand-calls/${callId}/take`)).status).toBe(404);
    expect((await as(w.supervisorA).post(`/stand-calls/${callId}/take`)).status).toBe(404);
    expect(await rowOf(callId)).toMatchObject({ status: 'OPEN', taken_by: null });
    expect(await auditOf(callId)).toEqual([]);
  });

  it('prendre et clore refusés (403) sur un événement CLOSED, rien changé', async () => {
    const callId = randomUUID();
    await withOwner(async (db) => {
      const { rows } = await db.query<{ pos_id: string }>(
        'SELECT pos_id FROM device WHERE id = $1',
        [ids.devClosed],
      );
      await db.query(
        `INSERT INTO stand_call (id, operator_id, event_id, device_id, pos_id, reason)
         VALUES ($1, $2, $3, $4, $5, 'CASH')`,
        [callId, w.ops.a, ids.eventClosed, ids.devClosed, rows[0]!.pos_id],
      );
    });
    const take = await as(supervisor2).post(`/stand-calls/${callId}/take`);
    expect([take.status, take.body.code]).toEqual([403, 'FORBIDDEN']);
    expect(await rowOf(callId)).toMatchObject({ status: 'OPEN' });
    await withOwner((db) =>
      db.query(
        `UPDATE stand_call SET status = 'TAKEN', taken_by = $2, taken_at = now() WHERE id = $1`,
        [callId, supervisor2.userId],
      ),
    );
    const close = await as(supervisor2).post(`/stand-calls/${callId}/close`, {
      outcome: 'RESOLVED',
    });
    expect(close.status).toBe(403);
    expect(await rowOf(callId)).toMatchObject({ status: 'TAKEN' });
  });

  it('FR-004 : clore par celui qui a pris ; issue du superviseur seulement ; clos : 409 ; audit ; le terminal lit « clos »', async () => {
    const { t, callId } = await seeded(supervisor);
    // Autre personne : 409 qui nomme le preneur ; issue réservée au terminal ou inconnue : 422.
    const other = await as(supervisor2).post(`/stand-calls/${callId}/close`, {
      outcome: 'RESOLVED',
    });
    expect([other.status, other.body.code]).toEqual([409, 'CONFLICT_STATE']);
    expect(other.body.detail).toMatch(/^Pris par Awa Superviseur à \d{2}:\d{2}$/);
    for (const body of [
      { outcome: 'CANCELLED_BY_STAND' },
      { outcome: 'X' },
      {},
      { outcome: 'RESOLVED', extra: 1 },
    ])
      expect([
        body,
        (await as(supervisor).post(`/stand-calls/${callId}/close`, body)).status,
      ]).toEqual([body, 422]);
    const ok = await as(supervisor).post(`/stand-calls/${callId}/close`, {
      outcome: 'REFERRED_TO_OPERATOR',
    });
    expect(ok.status).toBe(200);
    expect(contractViolations('StandCall', ok.body)).toEqual([]);
    expect(ok.body).toMatchObject({
      status: 'CLOSED',
      outcome: 'REFERRED_TO_OPERATOR',
      closed_by: supervisor.userId,
    });
    expect(await rowOf(callId)).toMatchObject({ closed_by: supervisor.userId });
    expect((await auditOf(callId)).map((a) => a.action)).toEqual([
      'STAND_CALL_TAKEN',
      'STAND_CALL_CLOSED',
    ]);
    const again = await as(supervisor).post(`/stand-calls/${callId}/close`, {
      outcome: 'RESOLVED',
    });
    expect(again.status).toBe(409);
    const view = await current(t);
    expect(view.status).toBe(200);
    expect(view.body).toMatchObject({ status: 'CLOSED', outcome: 'REFERRED_TO_OPERATOR' });
    expect((await as(supervisor2).post(`/stand-calls/${callId}/take`)).status).toBe(409);
  });

  it('clore un appel non pris : 409 ; hors périmètre ou autre rôle : 404 / 403', async () => {
    const { callId } = await seeded();
    const notTaken = await as(supervisor).post(`/stand-calls/${callId}/close`, {
      outcome: 'NO_ACTION',
    });
    expect([notTaken.status, notTaken.body.code]).toEqual([409, 'CONFLICT_STATE']);
    expect(
      (await as(supervisorB).post(`/stand-calls/${callId}/close`, { outcome: 'NO_ACTION' })).status,
    ).toBe(404);
    expect(
      (await as(w.operatorAdminA).post(`/stand-calls/${callId}/close`, { outcome: 'NO_ACTION' }))
        .status,
    ).toBe(403);
    expect(await rowOf(callId)).toMatchObject({ status: 'OPEN' });
  });

  it('concurrence : deux superviseurs prennent le même appel, un seul gagne, l’autre reçoit le 409 nommé', async () => {
    const { callId } = await seeded();
    const [a, b] = await Promise.all([
      as(supervisor).post(`/stand-calls/${callId}/take`),
      as(supervisor2).post(`/stand-calls/${callId}/take`),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const loser = a.status === 409 ? a : b;
    expect(loser.body.detail).toMatch(/^Pris par .+ à \d{2}:\d{2}$/);
  });

  // ------------------------------------------------------------------ C-006

  it('C-006 : le module n’introduit aucun faux ; ceux du test (identité, autorité) sont refusés en production', () => {
    const dir = join(__dirname, '../../../src/stand-calls');
    for (const file of readdirSync(dir)) {
      expect([file, /Fake|Stub|Mock/.test(readFileSync(join(dir, file), 'utf8'))]).toEqual([
        file,
        false,
      ]);
    }
    // Les faux utilisés ici (FakeIdp, FakeDeviceCa) sont ceux que `test/unit/production-guard.spec.ts` et
    // `device-ca.spec.ts` font refuser au démarrage en production.
    const guard = readFileSync(join(__dirname, '../../unit/production-guard.spec.ts'), 'utf8');
    expect(guard).toContain('aucun faux en production');
  });
});

const rank = (status: string): number => ({ OPEN: 0, TAKEN: 1, CLOSED: 2 })[status] ?? 3;
