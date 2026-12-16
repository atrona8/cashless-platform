// Annulation hors délai (SUP-08, mission 14m, lot WP03 ; FR-001 à FR-003, C-003, NFR-004 ; ADR-333 ; research R1).
// Monde des paiements (ventes réelles par la route), terminaux en HTTPS signé (trois preuves), personnel servi par
// l'application en clair. Écritures directes en base : amorçage seulement (recul de `recorded_at` d'une vente, passage
// d'un événement en CLOSING, recul de `decided_at`).
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { commitWhileWaiting, withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows } from '../../support/media-fixtures';
import type { PayTerminal } from '../payments/payments-fixtures';
import { ReversalWorld, type Sale } from '../reversals/reversal-fixtures';
import { seedPendingRequest } from './seed-request';

jest.setTimeout(300_000);

const REFUSAL = 'Vente déjà réglée au comptoir';

describe('Annulation hors délai : demandes du terminal, décision du superviseur (WP03)', () => {
  let rw: ReversalWorld;
  let app: INestApplication;
  let supervisor: TestPerson;
  let supervisor2: TestPerson;
  let supervisorOtherEvent: TestPerson;
  let supervisorOtherOperator: TestPerson;
  let organizerAdmin: TestPerson;
  let cashier: TestPerson;
  let otherEvent: Awaited<ReturnType<ReversalWorld['otherEvent']>>;

  const pw = () => rw.pw;
  const terminal = () => pw().terminal({ mode: 'KEYPAD_TPE' });

  const create = (
    term: PayTerminal,
    sale: Sale | { id: string },
    over: Record<string, unknown> = {},
    key: string | null = randomUUID(),
  ) =>
    term.t.request(pw().api.baseUrl, pw().api.tls.serverCaPem, {
      method: 'POST',
      path: '/device/sale-reversal-requests',
      body: {
        transaction_id: sale.id,
        reason: 'INPUT_ERROR',
        note: 'Erreur de saisie',
        vendor_session_id: term.sessionId,
        ...over,
      },
      ...(key ? { idempotencyKey: key } : {}),
    });
  const listDevice = (term: PayTerminal, query = '') =>
    term.t.request(pw().api.baseUrl, pw().api.tls.serverCaPem, {
      method: 'GET',
      path: `/device/sale-reversal-requests${query}`,
    });

  const as = (person: { token: string }, token = person.token) => ({
    get: (path: string) =>
      request(app.getHttpServer()).get(`/v1${path}`).set('Authorization', `Bearer ${token}`),
    post: (path: string, body?: unknown, key: string = randomUUID()) =>
      request(app.getHttpServer())
        .post(`/v1${path}`)
        .set('Authorization', `Bearer ${token}`)
        .set('Idempotency-Key', key)
        .send((body ?? {}) as object),
  });
  const validate = (who: TestPerson, id: string) =>
    as(who).post(`/sale-reversal-requests/${id}/validate`);
  const refuse = (who: TestPerson, id: string, reason: unknown = REFUSAL) =>
    as(who).post(`/sale-reversal-requests/${id}/refuse`, { refusal_reason: reason });
  const code = (res: { status: number; body: Record<string, unknown> }) => [
    res.status,
    res.body.code,
  ];

  /** Vente vieillie au-delà du délai d'annulation du terminal. */
  const agedSale = async (term?: PayTerminal) => {
    const t = term ?? (await terminal());
    const sale = await rw.sell(t);
    await rw.ageSale(sale.id, 120);
    return { t, sale };
  };
  /** Demande en attente neuve (vente vieillie + demande du terminal). */
  const pending = async () => {
    const { t, sale } = await agedSale();
    const res = await create(t, sale);
    expect(res.status).toBe(201);
    return { t, sale, id: String(res.body.request_id) };
  };
  /** Statut d'un événement par la fonction de la base (la seule voie), au nom de l'administrateur du prestataire. */
  const setStatus = (eventId: string, status: string) =>
    withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [pw().w.ops.a]);
      await db.query('SELECT set_event_status($1, $2, $3)', [
        eventId,
        status,
        pw().w.operatorAdminA.userId,
      ]);
    });
  const rowOf = async (id: string) =>
    (
      await ownerRows<{
        status: string;
        decided_by: string | null;
        refusal_reason: string | null;
        reversal_tx_id: string | null;
      }>(
        'SELECT status, decided_by, refusal_reason, reversal_tx_id FROM sale_reversal_request WHERE id = $1',
        [id],
      )
    )[0]!;
  const auditOf = (id: string) =>
    ownerRows<{ action: string; actor_id: string | null; origin: string }>(
      'SELECT action, actor_id, origin FROM audit_log WHERE object_id = $1 ORDER BY seq',
      [id],
    );
  const requestsOf = (txId: string) =>
    ownerRows<{ id: string; status: string }>(
      'SELECT id, status FROM sale_reversal_request WHERE transaction_id = $1 ORDER BY created_at',
      [txId],
    );

  beforeAll(async () => {
    rw = await ReversalWorld.create();
    app = await createTestApp({ identity: pw().w.idp });
    otherEvent = await rw.otherEvent();
    supervisor = await rw.supervisor();
    supervisor2 = await rw.supervisor();
    supervisorOtherEvent = await rw.supervisor({
      scope: { type: 'EVENT', id: otherEvent.eventId },
    });
    supervisorOtherOperator = await rw.supervisor({
      operatorId: pw().w.ops.b,
      scope: { type: 'ORGANIZER', id: pw().w.ids.organizerB },
    });
    organizerAdmin = await withOwner((db) =>
      pw().w.idp.createPerson(db, {
        operatorId: pw().w.ops.a,
        roles: [
          { role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: pw().w.ids.organizerA },
        ],
      }),
    );
    cashier = await rw.person('CASHIER');
    await withOwner(async (db) => {
      await db.query(`UPDATE app_user SET display_name = 'Awa Superviseur' WHERE id = $1`, [
        supervisor.userId,
      ]);
      await db.query(`UPDATE app_user SET display_name = 'Moussa Second' WHERE id = $1`, [
        supervisor2.userId,
      ]);
    });
  });
  afterAll(async () => {
    await app?.close();
    await rw?.close();
  });

  // ------------------------------------------------------------------ Parcours complet

  it('parcours : demande du terminal, file du superviseur, validation, solde rétabli exactement', async () => {
    const { t, sale } = await agedSale();
    expect(await pw().spendable(sale.media.walletId)).toBe(16_000);
    // Le délai est bien dépassé : l'annulation ordinaire (vendeur) est refusée.
    expect((await rw.reverse(t, sale.id)).status).toBe(409);

    const created = await create(t, sale, { reason: 'CUSTOMER_CANCELLED', note: 'Client parti' });
    expect(created.status).toBe(201);
    expect(contractViolations('SaleReversalRequestDeviceView', created.body)).toEqual([]);
    expect(created.body).toMatchObject({
      transaction_id: sale.id,
      status: 'PENDING',
      reason: 'CUSTOMER_CANCELLED',
      note: 'Client parti',
      refusal_reason: null,
      decided_by_name: null,
      decided_at: null,
    });
    // La vue du terminal ne porte aucun identifiant de personne ni de terminal.
    expect(Object.keys(created.body).sort()).toEqual(
      [
        'created_at',
        'decided_at',
        'decided_by_name',
        'note',
        'reason',
        'refusal_reason',
        'request_id',
        'status',
        'transaction_id',
      ].sort(),
    );
    const id = String(created.body.request_id);

    const queue = await as(supervisor).get(
      `/events/${pw().w.ids.eventA}/sale-reversal-requests?status=PENDING&limit=200`,
    );
    expect(queue.status).toBe(200);
    const item = (queue.body.data as Array<Record<string, unknown>>).find(
      (r) => r.request_id === id,
    )!;
    expect(contractViolations('SaleReversalRequest', item)).toEqual([]);
    expect(item).toMatchObject({
      status: 'PENDING',
      amount: 4000,
      vendor_display_name: pw().vendorName,
      device_id: t.t.deviceId,
      reversal_tx_id: null,
    });

    const done = await validate(supervisor, id);
    expect(done.status).toBe(200);
    expect(contractViolations('SaleReversalRequest', done.body)).toEqual([]);
    expect(done.body).toMatchObject({
      status: 'VALIDATED',
      decided_by_name: 'Awa Superviseur',
      refusal_reason: null,
    });
    const reversals = await rw.reversalsOf(sale.id);
    expect(reversals).toEqual([
      {
        id: done.body.reversal_tx_id,
        source: 'ONLINE',
        type: 'REVERSAL',
        approved_by: supervisor.userId,
      },
    ]);
    expect(await pw().spendable(sale.media.walletId)).toBe(20_000);
    expect(
      await ownerRows(
        'SELECT vendor_session_id, device_id, actor_user_id FROM sale_attribution WHERE transaction_id = $1',
        [done.body.reversal_tx_id],
      ),
    ).toEqual([
      { vendor_session_id: t.sessionId, device_id: t.t.deviceId, actor_user_id: supervisor.userId },
    ]);
    expect(await rowOf(id)).toMatchObject({
      status: 'VALIDATED',
      decided_by: supervisor.userId,
      reversal_tx_id: done.body.reversal_tx_id,
    });
    expect((await auditOf(id)).map((a) => [a.action, a.actor_id])).toEqual([
      ['SALE_REVERSAL_REQUESTED', null],
      ['SALE_REVERSAL_VALIDATED', supervisor.userId],
    ]);

    // Le terminal lit la décision (nom du superviseur seul) ; une seconde validation est un conflit.
    const mine = await listDevice(t);
    expect(mine.status).toBe(200);
    expect(contractViolations('SaleReversalRequestDevicePage', mine.body)).toEqual([]);
    expect((mine.body.data as Array<Record<string, unknown>>)[0]).toMatchObject({
      request_id: id,
      status: 'VALIDATED',
      decided_by_name: 'Awa Superviseur',
    });
    expect(code(await validate(supervisor, id))).toEqual([409, 'CONFLICT_STATE']);
    expect(await rw.reversalsOf(sale.id)).toHaveLength(1);
  });

  // ------------------------------------------------------------------ Refus de la création

  it('délai non dépassé : refusé (annulation ordinaire), aucune demande écrite', async () => {
    const t = await terminal();
    const sale = await rw.sell(t);
    expect(code(await create(t, sale))).toEqual([409, 'CONFLICT_STATE']);
    expect(await requestsOf(sale.id)).toEqual([]);
  });

  it('autre terminal : 404 neutre ; autre vendeur : 409 REVERSAL_NOT_ALLOWED ; sans session : 409', async () => {
    const owner = await terminal();
    const sale = await rw.sell(owner);
    await rw.ageSale(sale.id, 120);
    const other = await terminal();
    expect(code(await create(other, sale))).toEqual([404, 'NOT_FOUND']);
    // Vente d'un prestataire inconnu ou identifiant quelconque : même réponse.
    expect(code(await create(other, { id: randomUUID() }))).toEqual([404, 'NOT_FOUND']);
    // Un autre vendeur ouvre sa session sur le MÊME terminal.
    await withOwner((db) =>
      db.query(
        `UPDATE vendor_session SET closed_at = now(), closed_reason = 'LOGOUT' WHERE id = $1`,
        [owner.sessionId],
      ),
    );
    await pw().openSession(owner, await rw.otherVendor());
    expect(code(await create(owner, sale))).toEqual([409, 'REVERSAL_NOT_ALLOWED']);
    expect(code(await create(owner, sale, { vendor_session_id: undefined }))).toEqual([
      409,
      'VENDOR_SESSION_INVALID',
    ]);
    expect(code(await create(owner, sale, { vendor_session_id: randomUUID() }))).toEqual([
      409,
      'VENDOR_SESSION_INVALID',
    ]);
    expect(await requestsOf(sale.id)).toEqual([]);
  });

  it('une seule demande en attente par vente ; une nouvelle est permise après un refus', async () => {
    const { t, sale, id } = await pending();
    expect(code(await create(t, sale))).toEqual([409, 'CONFLICT_STATE']);
    expect(await requestsOf(sale.id)).toHaveLength(1);
    const refused = await refuse(supervisor, id);
    expect(refused.status).toBe(200);
    expect(refused.body).toMatchObject({
      status: 'REFUSED',
      refusal_reason: REFUSAL,
      decided_by_name: 'Awa Superviseur',
      reversal_tx_id: null,
    });
    // Aucune écriture au grand livre ; le terminal lit le motif.
    expect(await rw.reversalsOf(sale.id)).toEqual([]);
    expect(await pw().spendable(sale.media.walletId)).toBe(16_000);
    const second = await create(t, sale);
    expect(second.status).toBe(201);
    expect(await requestsOf(sale.id)).toHaveLength(2);
    const refusedView = (await listDevice(t, `?status=REFUSED&transaction_id=${sale.id}`)).body
      .data as Array<Record<string, unknown>>;
    expect(refusedView[0]).toMatchObject({ status: 'REFUSED', refusal_reason: REFUSAL });
    expect((await auditOf(id)).map((a) => a.action)).toEqual([
      'SALE_REVERSAL_REQUESTED',
      'SALE_REVERSAL_REFUSED',
    ]);
  });

  it('corps strict : champ inconnu, raison inconnue, note trop longue, identifiant faux : 422, rien écrit', async () => {
    const { t, sale } = await agedSale();
    const bodies: Array<Record<string, unknown>> = [
      { device_id: randomUUID() },
      { vendor_id: randomUUID() },
      { amount: 1 },
      { reason: 'BOGUS' },
      { note: 'x'.repeat(141) },
      { transaction_id: 'pas-un-uuid' },
    ];
    for (const over of bodies)
      expect(code(await create(t, sale, over))).toEqual([422, 'VALIDATION_FAILED']);
    expect(await requestsOf(sale.id)).toEqual([]);
  });

  it('refus : motif de moins de 10 ou de plus de 200 caractères, champ inconnu : 422, demande intacte', async () => {
    const { id } = await pending();
    for (const reason of ['court', 'x'.repeat(201), 12, null])
      expect(code(await refuse(supervisor, id, reason))).toEqual([422, 'VALIDATION_FAILED']);
    expect(
      code(
        await as(supervisor).post(`/sale-reversal-requests/${id}/refuse`, {
          refusal_reason: REFUSAL,
          x: 1,
        }),
      ),
    ).toEqual([422, 'VALIDATION_FAILED']);
    expect((await rowOf(id)).status).toBe('PENDING');
  });

  // ------------------------------------------------------------------ Droits et périmètre

  it('droits : caissier 403 ; superviseur d’un autre événement et d’un autre prestataire : 404 ; lecture élargie', async () => {
    const { id } = await pending();
    for (const who of [cashier, organizerAdmin])
      expect([(await validate(who, id)).status, (await refuse(who, id)).status]).toEqual([
        403, 403,
      ]);
    for (const who of [supervisorOtherEvent, supervisorOtherOperator]) {
      expect(code(await validate(who, id))).toEqual([404, 'NOT_FOUND']);
      expect(code(await refuse(who, id))).toEqual([404, 'NOT_FOUND']);
      expect(
        code(await as(who).get(`/events/${pw().w.ids.eventA}/sale-reversal-requests`)),
      ).toEqual([404, 'NOT_FOUND']);
    }
    expect(
      (await as(cashier).get(`/events/${pw().w.ids.eventA}/sale-reversal-requests`)).status,
    ).toBe(403);
    // Lecture : l'administrateur de l'organisateur et du prestataire voient la file.
    for (const who of [organizerAdmin, pw().w.operatorAdminA])
      expect(
        (await as(who).get(`/events/${pw().w.ids.eventA}/sale-reversal-requests`)).status,
      ).toBe(200);
    // …mais ne décident pas.
    expect((await validate(pw().w.operatorAdminA, id)).status).toBe(403);
    expect((await rowOf(id)).status).toBe('PENDING');
    expect(
      await rw.reversalsOf(
        (
          await ownerRows<{ transaction_id: string }>(
            'SELECT transaction_id FROM sale_reversal_request WHERE id = $1',
            [id],
          )
        )[0]!.transaction_id,
      ),
    ).toEqual([]);
  });

  it('sans réauthentification : 401 REAUTH_REQUIRED avant tout effet, aucune clé consommée', async () => {
    const { sale, id } = await pending();
    const stale = await pw().w.idp.accessToken(supervisor.subject, {
      auth_time: Math.floor(Date.now() / 1000) - 1000,
    });
    const absent = await pw().w.idp.accessToken(supervisor.subject, { auth_time: undefined });
    const key = randomUUID();
    for (const token of [stale, absent]) {
      const res = await as(supervisor, token).post(
        `/sale-reversal-requests/${id}/validate`,
        {},
        key,
      );
      expect(res.status).toBe(401);
      if (token === stale) expect(res.body.code).toBe('REAUTH_REQUIRED');
    }
    expect((await rowOf(id)).status).toBe('PENDING');
    expect(await rw.reversalsOf(sale.id)).toEqual([]);
    expect(
      await ownerRows('SELECT 1 FROM api_idempotency r WHERE r::text LIKE $1', [`%${key}%`]),
    ).toEqual([]);
    // Le refus n'exige pas de réauthentification récente (OP-N277 : seule la validation).
    expect((await refuse(supervisor, id)).status).toBe(200);
  });

  // ------------------------------------------------------------------ Concurrence

  it('deux superviseurs concurrents (deux connexions, verrou tenu) : une seule annulation, l’autre en conflit', async () => {
    const { sale, id } = await pending();
    const results = await commitWhileWaiting(
      { sql: 'SELECT id FROM sale_reversal_request WHERE id = $1 FOR UPDATE', params: [id] },
      { role: 'cashless_app', statement: 'sale_reversal_request_decide' },
      () => Promise.all([validate(supervisor, id), validate(supervisor2, id)]),
    );
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 409]);
    expect(results.find((r) => r.status === 409)!.body.code).toBe('CONFLICT_STATE');
    expect(await rw.reversalsOf(sale.id)).toHaveLength(1);
    expect(await pw().spendable(sale.media.walletId)).toBe(20_000);
    expect((await rowOf(id)).status).toBe('VALIDATED');
    expect((await auditOf(id)).filter((a) => a.action === 'SALE_REVERSAL_VALIDATED')).toHaveLength(
      1,
    );
  });

  it('validation et refus concurrents : une seule décision, jamais d’annulation avec un refus', async () => {
    const { sale, id } = await pending();
    const results = await commitWhileWaiting(
      { sql: 'SELECT id FROM sale_reversal_request WHERE id = $1 FOR UPDATE', params: [id] },
      { role: 'cashless_app', statement: 'sale_reversal_request_decide' },
      () => Promise.all([validate(supervisor, id), refuse(supervisor2, id)]),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const row = await rowOf(id);
    const reversals = await rw.reversalsOf(sale.id);
    if (row.status === 'VALIDATED') expect(reversals).toHaveLength(1);
    else expect(reversals).toHaveLength(0);
    expect(['VALIDATED', 'REFUSED']).toContain(row.status);
  });

  it('même clé d’idempotence rejouée : même réponse, une seule annulation', async () => {
    const { sale, id } = await pending();
    const key = randomUUID();
    const first = await as(supervisor).post(`/sale-reversal-requests/${id}/validate`, {}, key);
    const replay = await as(supervisor).post(`/sale-reversal-requests/${id}/validate`, {}, key);
    expect([first.status, replay.status]).toEqual([200, 200]);
    expect(replay.body).toEqual(first.body);
    expect(await rw.reversalsOf(sale.id)).toHaveLength(1);
  });

  // ------------------------------------------------------------------ Vente annulée entre-temps, clôture

  it('vente annulée entre la demande et la décision : 409 ALREADY_REVERSED, demande refusée ALREADY_REVERSED', async () => {
    const { t, sale, id } = await pending();
    // Le SUPERVISOR au terminal (jeton sur place) annule la vente entre-temps.
    const { res } = await rw.reverseWithToken(t, sale.id, supervisor);
    expect(res.status).toBe(201);
    expect(code(await validate(supervisor2, id))).toEqual([409, 'ALREADY_REVERSED']);
    expect(await rowOf(id)).toMatchObject({
      status: 'REFUSED',
      refusal_reason: 'ALREADY_REVERSED',
      decided_by: supervisor2.userId,
      reversal_tx_id: null,
    });
    expect(await rw.reversalsOf(sale.id)).toHaveLength(1);
    expect((await auditOf(id)).map((a) => a.action)).toEqual([
      'SALE_REVERSAL_REQUESTED',
      'SALE_REVERSAL_REFUSED',
    ]);
    expect(code(await create(t, sale))).toEqual([409, 'ALREADY_REVERSED']);
  });

  it('clôture : un événement qui quitte LIVE et CLOSING refuse ses demandes en attente (EVENT_CLOSED) ; en CLOSING, la décision reste permise', async () => {
    const { eventId } = otherEvent;
    const seed = () =>
      withOwner(async (db) =>
        seedPendingRequest(db, {
          operatorId: pw().w.ops.a,
          eventId,
          actorId: pw().w.operatorAdminA.userId,
          ledgerId: (
            await db.query<{ id: string }>(
              `SELECT id FROM ledger WHERE scope_type = 'EVENT' AND scope_id = $1`,
              [eventId],
            )
          ).rows[0]!.id,
        }),
      );
    const first = await seed();
    const second = await seed();
    await setStatus(eventId, 'CLOSING');
    expect((await refuse(supervisorOtherEvent, first.requestId)).status).toBe(200);
    await setStatus(eventId, 'RECONCILING');
    expect(await rowOf(second.requestId)).toMatchObject({
      status: 'REFUSED',
      refusal_reason: 'EVENT_CLOSED',
      decided_by: null,
    });
    expect(code(await refuse(supervisorOtherEvent, second.requestId))).toEqual([
      409,
      'EVENT_CLOSING',
    ]);
    expect(code(await validate(supervisorOtherEvent, second.requestId))).toEqual([
      409,
      'EVENT_CLOSING',
    ]);
  });

  // ------------------------------------------------------------------ Lectures

  it('lecture du terminal : seulement ses demandes ; décidées depuis plus de 24 h absentes sauf filtre ; pagination', async () => {
    const { t, sale, id } = await pending();
    const other = await pending();
    const mine = (await listDevice(t, '?limit=200')).body.data as Array<Record<string, unknown>>;
    expect(mine.map((r) => r.request_id)).toContain(id);
    expect(mine.map((r) => r.request_id)).not.toContain(other.id);
    await refuse(supervisor, id);
    // Recul de la décision (amorçage : la garde de la table est coupée le temps de la mise à jour).
    await withOwner(async (db) => {
      await db.query('ALTER TABLE sale_reversal_request DISABLE TRIGGER USER');
      try {
        await db.query(
          `UPDATE sale_reversal_request SET decided_at = decided_at - interval '25 hours' WHERE id = $1`,
          [id],
        );
      } finally {
        await db.query('ALTER TABLE sale_reversal_request ENABLE TRIGGER USER');
      }
    });
    const after = (await listDevice(t, '?limit=200')).body.data as Array<Record<string, unknown>>;
    expect(after.map((r) => r.request_id)).not.toContain(id);
    const filtered = (await listDevice(t, `?transaction_id=${sale.id}`)).body.data as Array<
      Record<string, unknown>
    >;
    expect(filtered.map((r) => r.request_id)).toContain(id);
    const first = await listDevice(t, '?status=REFUSED&limit=1');
    expect(first.status).toBe(200);
    expect(code(await listDevice(t, '?status=BOGUS'))).toEqual([422, 'VALIDATION_FAILED']);
    expect(code(await listDevice(t, '?transaction_id=x'))).toEqual([422, 'VALIDATION_FAILED']);
  });

  it('lecture du personnel : PENDING d’abord (le plus ancien en tête), pagination par curseur, filtre invalide 422', async () => {
    const one = await pending();
    const two = await pending();
    const path = `/events/${pw().w.ids.eventA}/sale-reversal-requests`;
    await refuse(supervisor, one.id);
    const all = (await as(supervisor).get(`${path}?limit=200`)).body.data as Array<
      Record<string, unknown>
    >;
    const firstDecided = all.findIndex((r) => r.status !== 'PENDING');
    expect(all.slice(0, firstDecided).every((r) => r.status === 'PENDING')).toBe(true);
    expect(all.slice(firstDecided).every((r) => r.status !== 'PENDING')).toBe(true);
    expect(all.findIndex((r) => r.request_id === two.id)).toBeLessThan(firstDecided);
    const page = await as(supervisor).get(`${path}?limit=1`);
    expect(page.body.has_more).toBe(true);
    expect(
      (await as(supervisor).get(`${path}?cursor=${page.body.next_cursor}&limit=1`)).status,
    ).toBe(200);
    expect(code(await as(supervisor).get(`${path}?status=BOGUS`))).toEqual([
      422,
      'VALIDATION_FAILED',
    ]);
    expect(code(await as(supervisor).get(`${path}?limit=0`))).toEqual([400, 'VALIDATION_FAILED']);
  });

  // ------------------------------------------------------------------ Hors ligne (FR-003)

  it('hors ligne : la demande n’existe pas dans le protocole de synchronisation, aucune route ne la sert', () => {
    const root = join(__dirname, '../../..');
    const contract = readFileSync(join(root, '../../packages/contracts/openapi.yaml'), 'utf8');
    const paths = [...contract.matchAll(/^ {2}(\/[^\n:]*):\s*$/gm)].map((m) => m[1]!);
    const served = paths.filter((p) => p.includes('sale-reversal'));
    expect(served.sort()).toEqual(
      [
        '/device/sale-reversal-requests',
        '/events/{event_id}/sale-reversal-requests',
        '/sale-reversal-requests/{request_id}/refuse',
        '/sale-reversal-requests/{request_id}/validate',
      ].sort(),
    );
    // Aucun type d'opération de lot hors ligne, aucun chemin de synchronisation ne porte la demande.
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const full = join(dir, name);
        return statSync(full).isDirectory() ? walk(full) : [full];
      });
    for (const file of walk(join(root, 'src/offline')).filter((f) => f.endsWith('.ts')))
      expect([file, /sale[-_]reversal[-_]request/i.test(readFileSync(file, 'utf8'))]).toEqual([
        file,
        false,
      ]);
  });

  it('événement en CLOSING : une nouvelle demande est refusée (409 EVENT_CLOSING), une demande en attente se valide encore', async () => {
    const waiting = await pending();
    const { t, sale } = await agedSale();
    const eventId = pw().w.ids.eventA;
    await setStatus(eventId, 'CLOSING');
    try {
      expect(code(await create(t, sale))).toEqual([409, 'EVENT_CLOSING']);
      expect((await validate(supervisor, waiting.id)).status).toBe(200);
      expect(await rw.reversalsOf(waiting.sale.id)).toHaveLength(1);
    } finally {
      await setStatus(eventId, 'LIVE').catch(() => undefined);
    }
  });
});
