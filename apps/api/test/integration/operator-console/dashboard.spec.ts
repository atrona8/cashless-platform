// `getOperatorDashboard` (mission 14f, WP03 ; FR-014, NFR-003, NFR-005, SC-004) : chaque indicateur à sa valeur
// attendue sur un jeu construit, jour local de chaque événement, rôles, cloisonnement, lecture sans trace.
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';
import { seedConsoleWorld, type WorldIds } from './console-world';

jest.setTimeout(300_000);

describe('tableau de bord du prestataire (getOperatorDashboard)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let ids: WorldIds;
  let adminB: TestPerson;
  let organizerB: TestPerson;
  let emptyOperatorAdmin: TestPerson;
  let emptyOperator: string;
  const bearer = (p: TestPerson) => ({ Authorization: `Bearer ${p.token}` });
  const get = (operator: string, p: TestPerson) =>
    request(app.getHttpServer()).get(`/v1/operators/${operator}/dashboard`).set(bearer(p));

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      ids = await seedConsoleWorld(db, w.ops.a, { label: 'ALPHA' });
      await seedConsoleWorld(db, w.ops.b, { label: 'BRAVO', amountBase: 7 });
      adminB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
      });
      organizerB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: w.ids.organizerB }],
      });
      // Prestataire sans aucun événement en cours.
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO party (kind, legal_name, country_code) VALUES ('OPERATOR', 'Prestataire vide', 'SN') RETURNING id`,
      );
      emptyOperator = rows[0]!.id;
      emptyOperatorAdmin = await w.idp.createPerson(db, {
        operatorId: emptyOperator,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: emptyOperator }],
      });
    });
    app = await createTestApp({ identity: w.idp });
  });
  afterAll(async () => {
    await app?.close();
  });

  it('chaque indicateur prend sa valeur attendue', async () => {
    const res = await get(w.ops.a, w.operatorAdminA);
    expect(res.status).toBe(200);
    const d = res.body;
    expect(d.events_live).toBe(3); // Dakar, Tokyo (terminé, encore LIVE), Paris ; le brouillon n'en est pas
    expect(d.organizers_live).toBe(2);
    // Dakar : 23 h 30 locale d'aujourd'hui (1 000 app) + guichet 2 000 + espèces 3 000 ; 00 h 30 demain, 23 h 30 hier,
    // attente et brouillon : non. Tokyo : 100 app. Paris : 50 guichet.
    expect(d.topups_today).toEqual([
      { currency: 'EUR', total: 50, app: 0 },
      { currency: 'XOF', total: 6100, app: 1100 },
    ]);
    expect(d.devices).toEqual({ online: 1, offline: 2 }); // suspendu et brouillon exclus
    expect(d.payouts_to_process).toEqual({ to_validate: 2, to_pay: 1 });
    expect(d.alerts).toEqual(
      expect.arrayContaining([
        { kind: 'APP_TOPUP_TO_REFUND', count: 2, event_id: null },
        { kind: 'EVENT_ENDED_STILL_LIVE', count: 1, event_id: ids.liveEnded },
      ]),
    );
    expect(d.alerts).toHaveLength(2);
    const byId = Object.fromEntries(
      d.live_events.map((e: { event_id: string }) => [e.event_id, e]),
    );
    expect(Object.keys(byId).sort()).toEqual([ids.live1, ids.liveEnded, ids.liveEur].sort());
    expect(byId[ids.live1]).toMatchObject({
      name: 'ALPHA Dakar Live',
      organizer_id: ids.organizer1,
      organizer_name: 'ALPHA Orga 1',
      currency: 'XOF',
      topups_today: 6000,
      topups_today_app: 1000,
      open_anomalies: 3,
    });
    expect(byId[ids.liveEnded]).toMatchObject({
      topups_today: 100,
      topups_today_app: 100,
      open_anomalies: 0,
    });
    expect(byId[ids.liveEur]).toMatchObject({
      currency: 'EUR',
      topups_today: 50,
      open_anomalies: 1,
    });
    expect(new Date(d.generated_at).getTime()).not.toBeNaN();
  });

  it('aucune donnée du prestataire B chez A, et inversement ; montants propres à chacun', async () => {
    const a = await get(w.ops.a, w.operatorAdminA);
    expect(a.text).not.toContain('BRAVO');
    const b = await get(w.ops.b, adminB);
    expect(b.status).toBe(200);
    expect(b.text).not.toContain('ALPHA');
    expect(b.body.topups_today).toEqual([
      { currency: 'EUR', total: 350, app: 0 },
      { currency: 'XOF', total: 42700, app: 7700 },
    ]);
  });

  it('aucun événement en cours : 200 et listes vides', async () => {
    const res = await get(emptyOperator, emptyOperatorAdmin);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      events_live: 0,
      organizers_live: 0,
      topups_today: [],
      devices: { online: 0, offline: 0 },
      payouts_to_process: { to_validate: 0, to_pay: 0 },
      alerts: [],
      live_events: [],
    });
  });

  it('mission RS : clôture en retard, versement bloqué et échecs d’enrôlement, au seul prestataire concerné', async () => {
    const alerts = async (operator = w.ops.a, p = w.operatorAdminA) =>
      (await get(operator, p)).body.alerts as { kind: string; count: number; event_id: string }[];
    const kinds = ['CLOSING_LATE', 'PAYOUT_BLOCKED', 'ENROLLMENT_FAILURES'];
    const mine = async () => (await alerts()).filter((a) => kinds.includes(a.kind));
    const failures = (n: number) =>
      withOwner((db) =>
        db.query(
          `INSERT INTO device_enrollment_attempt (operator_id, code_hash, address, result)
           SELECT $1, sha256(convert_to('tableau', 'UTF8')), '203.0.113.9', 'CODE_INVALID'
             FROM generate_series(1, $2::int)`,
          [w.ops.a, n],
        ),
      );
    await failures(20);
    expect(await mine()).toEqual([]);
    await failures(1);
    expect(await mine()).toEqual([{ kind: 'ENROLLMENT_FAILURES', count: 21, event_id: null }]);
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO staff_notification (operator_id, recipient_user_id, kind, event_id, expected_step, reminder_no)
         VALUES ($1, $2, 'CLOSING_ESCALATION', $3, 'CLOSING', 4)`,
        [w.ops.a, w.operatorAdminA.userId, ids.live1],
      );
      await db.query('SET session_replication_role = replica');
      await db.query(
        `INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, method, status, initiated_by,
                             prepared_by_system, prepared_at, due_date, blocked_reason, blocked_by)
         SELECT $1, l.id, $1, 500, 'CASH', 'BLOCKED', $3, true, now(), current_date, 'Essai', $3
           FROM ledger l WHERE l.scope_type = 'EVENT' AND l.scope_id = $2`,
        [w.ops.a, ids.live1, w.platformAdmin.userId],
      );
      await db.query('SET session_replication_role = DEFAULT');
    });
    expect(await mine()).toEqual([
      { kind: 'CLOSING_LATE', count: 1, event_id: ids.live1 },
      { kind: 'PAYOUT_BLOCKED', count: 1, event_id: ids.live1 },
      { kind: 'ENROLLMENT_FAILURES', count: 21, event_id: null },
    ]);
    const other = (await alerts(w.ops.b, adminB)).filter((a) => kinds.includes(a.kind));
    expect(other).toEqual([]);
    // Étape attendue atteinte : le retard disparaît, sans attendre le travail planifié.
    await withOwner(async (db) => {
      await db.query('SET session_replication_role = replica');
      await db.query(`UPDATE event SET status = 'CLOSING' WHERE id = $1`, [ids.live1]);
      await db.query('SET session_replication_role = DEFAULT');
    });
    expect((await mine()).map((a) => a.kind)).toEqual(['PAYOUT_BLOCKED', 'ENROLLMENT_FAILURES']);
  });

  it('rôles : ORGANIZER_ADMIN et PLATFORM_ADMIN refusés (403), autre prestataire 404, sans jeton 401', async () => {
    expect((await get(w.ops.b, organizerB)).status).toBe(403);
    expect((await get(w.ops.a, w.organizerAdminA)).status).toBe(403);
    expect((await get(w.ops.a, w.platformAdmin)).status).toBe(403);
    expect((await get(w.ops.a, adminB)).status).toBe(404);
    const anonymous = await request(app.getHttpServer()).get(`/v1/operators/${w.ops.a}/dashboard`);
    expect(anonymous.status).toBe(401);
  });

  it('une lecture ne crée ni audit ni écriture au grand livre', async () => {
    const count = async () =>
      (
        await ownerRows<{ audits: string; tx: string }>(
          `SELECT (SELECT count(*) FROM audit_log WHERE operator_id = $1)::text AS audits,
                  (SELECT count(*) FROM journal_transaction WHERE operator_id = $1)::text AS tx`,
          [w.ops.a],
        )
      )[0]!;
    const before = await count();
    await get(w.ops.a, w.operatorAdminA);
    expect(await count()).toEqual(before);
  });

  it('NFR-005 : 20 appels sur le jeu construit, p95 notée (≤ 1 s)', async () => {
    const times: number[] = [];
    for (let i = 0; i < 20; i += 1) {
      const t0 = process.hrtime.bigint();
      const res = await get(w.ops.a, w.operatorAdminA);
      times.push(Number(process.hrtime.bigint() - t0) / 1e6);
      expect(res.status).toBe(200);
    }
    times.sort((x, y) => x - y);
    const p95 = times[Math.ceil(0.95 * times.length) - 1]!;
    console.info(
      `p95 getOperatorDashboard (20 appels) : ${p95.toFixed(1)} ms ; médiane ${times[9]!.toFixed(1)} ms`,
    );
    expect(p95).toBeLessThan(1000);
  });
});
