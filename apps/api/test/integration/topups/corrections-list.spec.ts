// Intégration : liste des corrections de recharges en espèces (`listCashTopupCorrections`, mission RE, lot WP07 ;
// FR-018). Les recharges visées sont réelles (`createDeskTopup`) : l'ancien montant vient de leurs écritures. La
// ligne de correction est posée par le propriétaire, déclencheurs désactivés : l'écriture elle-même appartient à
// `correctDeskTopup` (WP04) et à la base (WP02), qui la prouvent.
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createCashWorld, type CashWorld } from '../../support/cash-fixtures';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows as rows } from '../../support/media-fixtures';

jest.setTimeout(300_000);

interface Seeded {
  id: string;
  wrong: string;
  reversal: string;
  corrected: string | null;
  at: string;
  cashier: TestPerson;
  supervisor: TestPerson;
}

describe('liste des corrections de recharges en espèces', () => {
  let c: CashWorld;
  let cashier2: TestPerson;
  let supervisor2: TestPerson;
  let eventSupervisor: TestPerson;
  let otherEventSupervisor: TestPerson;
  let operatorAdminB: TestPerson;
  let organizerAdminB: TestPerson;
  let supervisorB: TestPerson;
  let organizerSupervisor: TestPerson;
  let otherOrganizerAdmin: TestPerson;
  let revokedSupervisor: TestPerson;
  let otherEvent: string;
  /** De la plus récente à la plus ancienne. */
  let seeded: Seeded[];

  beforeAll(async () => {
    c = await createCashWorld();
    otherEvent = randomUUID();
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id,
                            funds_holder)
         SELECT $1, operator_id, organizer_id, 'Autre événement', currency, timezone, jurisdiction_id,
                funds_holder FROM event WHERE id = $2`,
        [otherEvent, c.w.ids.eventA],
      );
      const person = (operatorId: string, role: string, scopeType: string, scopeId: string) =>
        c.w.idp.createPerson(db, {
          operatorId,
          roles: [{ role, scopeType, scopeId }] as never,
        });
      const a = c.w.ops.a;
      cashier2 = await person(a, 'CASHIER', 'EVENT', c.w.ids.eventA);
      supervisor2 = await person(a, 'SUPERVISOR', 'EVENT', c.w.ids.eventA);
      eventSupervisor = supervisor2;
      otherEventSupervisor = await person(a, 'SUPERVISOR', 'EVENT', otherEvent);
      organizerSupervisor = await person(a, 'SUPERVISOR', 'ORGANIZER', c.w.ids.organizerA);
      const otherOrganizer = randomUUID();
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
         VALUES ($1, 'ORGANIZER', $2, 'Autre organisateur', 'SN')`,
        [otherOrganizer, a],
      );
      otherOrganizerAdmin = await person(a, 'ORGANIZER_ADMIN', 'ORGANIZER', otherOrganizer);
      revokedSupervisor = await person(a, 'SUPERVISOR', 'EVENT', c.w.ids.eventA);
      await db.query(
        `UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = $2
          WHERE user_id = $1`,
        [revokedSupervisor.userId, c.w.organizerAdminA.userId],
      );
      const b = c.w.ops.b;
      operatorAdminB = await person(b, 'OPERATOR_ADMIN', 'OPERATOR', b);
      organizerAdminB = await person(b, 'ORGANIZER_ADMIN', 'ORGANIZER', c.w.ids.organizerB);
      supervisorB = await person(b, 'SUPERVISOR', 'ORGANIZER', c.w.ids.organizerB);
      for (const [p, name] of [
        [c.w.cashierA, 'Awa Caisse'],
        [cashier2, 'Bara Caisse'],
        [c.w.supervisorA, 'Coumba Superviseure'],
        [supervisor2, 'Demba Superviseur'],
      ] as const)
        await db.query('UPDATE app_user SET display_name = $2 WHERE id = $1', [p.userId, name]);
    });
    const plan = [
      // [montant saisi, montant corrigé, motif, caissier, superviseur, instant]
      [5000, 500, 'AMOUNT_ERROR', c.w.cashierA, c.w.supervisorA, '2026-12-20T10:00:00.000Z'],
      [7000, null, 'CASH_NOT_RECEIVED', cashier2, c.w.supervisorA, '2026-12-21T10:00:00.000Z'],
      [9000, null, 'WRONG_MEDIA', c.w.cashierA, supervisor2, '2026-12-22T10:00:00.000Z'],
    ] as const;
    const out: Seeded[] = [];
    for (const [amount, corrected, reason, cashier, supervisor, at] of plan) {
      const media = await c.fresh(c.batches.plain);
      await c.activate(media);
      const res = await c.topup(c.topupBody(media, amount));
      expect(res.status).toBe(201);
      const row: Seeded = {
        id: randomUUID(),
        wrong: res.body.transaction_id as string,
        reversal: randomUUID(),
        corrected: corrected === null ? null : randomUUID(),
        at,
        cashier,
        supervisor,
      };
      await withOwner(async (db) => {
        await db.query('SET session_replication_role = replica');
        await db.query(
          `INSERT INTO cash_topup_correction (id, operator_id, event_id, ledger_id, wrong_tx_id,
             corrected_tx_id, corrected_amount, reversal_tx_id, cash_session_id, device_id, media_id,
             requested_by, approved_by, approval_jti, reason, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
          [
            row.id,
            c.w.ops.a,
            c.w.ids.eventA,
            c.w.ids.ledgerA,
            row.wrong,
            row.corrected,
            corrected,
            row.reversal,
            c.session.sessionId,
            c.device.deviceId,
            media.id,
            cashier.userId,
            supervisor.userId,
            randomUUID(),
            reason,
            at,
          ],
        );
        await db.query('SET session_replication_role = origin');
      });
      out.unshift(row);
    }
    seeded = out;
  });
  afterAll(async () => {
    await c?.close();
  });

  const list = (who: TestPerson | null, query = '', eventId = c.w.ids.eventA) => {
    const req = request(c.app.getHttpServer()).get(
      `/v1/events/${eventId}/cash-topup-corrections${query}`,
    );
    return who ? req.set('Authorization', `Bearer ${who.token}`) : req;
  };
  const ids = (res: request.Response) =>
    (res.body.data as Array<{ correction_id: string }>).map((r) => r.correction_id);

  it('rend les corrections, les plus récentes d’abord, avec les seuls champs du contrat', async () => {
    const res = await list(c.w.organizerAdminA);
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual(seeded.map((r) => r.id));
    expect(res.body.has_more).toBe(false);
    expect(res.body.next_cursor).toBeNull();
    const oldest = seeded[2]!;
    expect(res.body.data[2]).toEqual({
      correction_id: oldest.id,
      created_at: oldest.at,
      wrong_transaction_id: oldest.wrong,
      reversal_transaction_id: oldest.reversal,
      corrected_transaction_id: oldest.corrected,
      old_amount: 5000,
      new_amount: 500,
      currency: 'XOF',
      reason: 'AMOUNT_ERROR',
      cashier_id: oldest.cashier.userId,
      cashier_name: 'Awa Caisse',
      supervisor_id: oldest.supervisor.userId,
      supervisor_name: 'Coumba Superviseure',
      cash_session_id: c.session.sessionId,
    });
    expect(res.body.data[0]).toMatchObject({
      old_amount: 9000,
      new_amount: null,
      corrected_transaction_id: null,
    });
  });

  it('filtre par caissier, superviseur et période (début inclus, fin exclue)', async () => {
    const [third, second, first] = seeded as [Seeded, Seeded, Seeded];
    const of = async (query: string) => {
      const res = await list(c.w.supervisorA, query);
      expect(res.status).toBe(200);
      return ids(res);
    };
    expect(await of(`?cashier_id=${c.w.cashierA.userId}`)).toEqual([third.id, first.id]);
    expect(await of(`?supervisor_id=${c.w.supervisorA.userId}`)).toEqual([second.id, first.id]);
    expect(
      await of(`?cashier_id=${c.w.cashierA.userId}&supervisor_id=${supervisor2.userId}`),
    ).toEqual([third.id]);
    expect(await of(`?from=${second.at}`)).toEqual([third.id, second.id]);
    expect(await of(`?to=${second.at}`)).toEqual([first.id]);
    expect(await of(`?from=${second.at}&to=${third.at}`)).toEqual([second.id]);
    // Personne d'un autre partenaire, ou inconnue : page vide, rien d'elle.
    expect(await of(`?cashier_id=${supervisorB.userId}`)).toEqual([]);
    expect(await of(`?supervisor_id=${randomUUID()}`)).toEqual([]);
  });

  it('pagine par curseur ; au-delà de la fin : page vide', async () => {
    const first = await list(c.w.organizerAdminA, '?limit=2');
    expect(ids(first)).toEqual(seeded.slice(0, 2).map((r) => r.id));
    expect(first.body.has_more).toBe(true);
    const next = await list(
      c.w.organizerAdminA,
      `?limit=2&cursor=${first.body.next_cursor as string}`,
    );
    expect(ids(next)).toEqual([seeded[2]!.id]);
    expect(next.body).toMatchObject({ has_more: false, next_cursor: null });
    const past = Buffer.from(
      JSON.stringify({ t: '2000-01-01 00:00:00+00', i: randomUUID() }),
    ).toString('base64url');
    const beyond = await list(c.w.organizerAdminA, `?cursor=${past}`);
    expect(beyond.status).toBe(200);
    expect(beyond.body).toEqual({ data: [], has_more: false, next_cursor: null });
  });

  it('une correction d’un autre événement du même organisateur n’apparaît pas', async () => {
    const res = await list(c.w.organizerAdminA, '', otherEvent);
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([]);
  });

  it('filtre, curseur ou limite invalide', async () => {
    const bad = [
      '?cashier_id=abc',
      '?supervisor_id=abc',
      '?from=hier',
      '?to=2026-02-30T00:00:00Z',
      '?from=2026-12-20',
      // Hors des années 1 à 9999 une fois en temps universel : la base les refuserait (500).
      '?from=0000-01-01T00:00:00Z',
      '?from=0001-01-01T00:00:00%2B14:00',
      '?to=9999-12-31T23:59:59-14:00',
      '?cursor=%%%',
      `?cursor=${Buffer.from('{"t":"x","i":"y"}').toString('base64url')}`,
      `?cashier_id=${randomUUID()}&cashier_id=${randomUUID()}`,
    ];
    for (const query of bad) {
      const res = await list(c.w.organizerAdminA, query);
      expect({ query, status: res.status, code: res.body.code }).toEqual({
        query,
        status: 422,
        code: 'VALIDATION_FAILED',
      });
    }
    for (const query of ['?limit=0', '?limit=201', '?limit=dix'])
      expect((await list(c.w.organizerAdminA, query)).status).toBe(400);
  });

  it('superviseur de l’événement admis ; autres rôles refusés ; hors portée : 404 neutre', async () => {
    expect((await list(eventSupervisor)).status).toBe(200);
    expect(ids(await list(organizerSupervisor))).toEqual(seeded.map((r) => r.id));
    const expected: Array<[string, TestPerson | null, number]> = [
      ['sans jeton', null, 401],
      ['caissier de l’événement', c.w.cashierA, 403],
      ['administrateur du prestataire', c.w.operatorAdminA, 403],
      ['superviseur d’un autre événement', otherEventSupervisor, 404],
      ['autre organisateur du même partenaire', otherOrganizerAdmin, 404],
      ['superviseur au rôle retiré', revokedSupervisor, 403],
      ['administrateur du prestataire B', operatorAdminB, 403],
      ['organisateur B', organizerAdminB, 404],
      ['superviseur B', supervisorB, 404],
      ['caissier B', c.w.cashierB, 403],
    ];
    for (const [who, person, status] of expected) {
      const res = await list(person);
      expect({ who, status: res.status }).toEqual({ who, status });
      for (const secret of [seeded[0]!.id, seeded[0]!.wrong, 'Awa Caisse'])
        expect(res.text).not.toContain(secret);
    }
    expect((await list(c.w.organizerAdminA, '', randomUUID())).status).toBe(404);
    expect((await list(c.w.organizerAdminA, '', 'pas-un-uuid')).status).toBe(404);
  });

  it('une lecture n’écrit rien', async () => {
    const count = () =>
      rows<{ n: number }>(
        `SELECT ((SELECT count(*) FROM audit_log WHERE operator_id = $1)
                 + (SELECT count(*) FROM journal_transaction WHERE operator_id = $1))::int AS n`,
        [c.w.ops.a],
      ).then((r) => r[0]!.n);
    const before = await count();
    await list(c.w.organizerAdminA);
    expect(await count()).toBe(before);
  });
});
