// Intégration : `unlockCashier` (mission E, WP08 ; interfaces.md §1.1 ; FR-014, NFR-001). Deux voies : la personne
// (ORGANIZER_ADMIN, SUPERVISOR de l'événement ; authentification récente) et le terminal (`X-Approval-Token`, valideur
// SUPERVISOR, jeton lié à l'action en base). Le blocage se lève SANS toucher au PIN ; jamais par la personne bloquée.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { actHash } from '../../../src/approval/onsite/act-hash';
import { DeviceTokenService } from '../../../src/device-tokens/device-token.service';
import { FakeDeviceCa } from '../../../src/device-ca/fake-device-ca';
import { TERMINAL_IDENTITY } from '../../../src/identity/staff-accounts/terminal-identity';
import { seedEventWithDevice } from '../../support/approval-event';
import { createTestApp, startHttpsApp, type HttpsTestApp } from '../../support/app';
import { TestTerminal } from '../../support/test-terminal';
import { withOwner } from '../../support/db';
import { createTestDevice, type TestDevice } from '../../support/fake-device';
import { FakeIdp, type TestPerson } from '../../support/fake-idp';
import { issueApproval, SigningTerminalIdentity } from '../../support/terminal-realm-tokens';
import { createOperators } from '../transverse/fixtures';

const PIN = '482915';
const WRONG = '915284';

describe('unlockCashier', () => {
  let idp: FakeIdp;
  let identity: SigningTerminalIdentity;
  let app: INestApplication;
  let operatorId: string;
  let organizer: string;
  let eventId: string;
  let otherEventId: string;
  let desk: TestDevice;
  let api: HttpsTestApp;
  let terminal: TestTerminal;
  let admin: TestPerson;
  let supervisor: TestPerson;
  let otherSupervisor: TestPerson;

  beforeAll(async () => {
    idp = await FakeIdp.create();
    identity = idp.terminal.identity();
    operatorId = (await createOperators()).a;
    organizer = randomUUID();
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES ($1, 'ORGANIZER', $2, 'Org', 'SN')`,
        [organizer, operatorId],
      );
      ({ eventId } = await seedEventWithDevice(db, operatorId, organizer));
      ({ eventId: otherEventId } = await seedEventWithDevice(db, operatorId, organizer));
      desk = await createTestDevice(db, { operatorId, eventId, kind: 'TOPUP' });
      admin = await idp.createPerson(db, {
        operatorId,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: organizer }],
      });
      supervisor = await idp.createPerson(db, {
        operatorId,
        roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: eventId }],
      });
      otherSupervisor = await idp.createPerson(db, {
        operatorId,
        roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: otherEventId }],
      });
    });
    const overrides = [{ provide: TERMINAL_IDENTITY, useValue: identity }];
    // Terminal RÉEL (trois preuves) pour la voie du terminal : `DeviceOrCallerAuth` exige un marqueur de terminal.
    api = await startHttpsApp(undefined, { identity: idp, overrides });
    const ca = await FakeDeviceCa.fromFiles({
      certFile: api.tls.deviceCaCertFile,
      keyFile: api.tls.deviceCaFakeKeyFile,
    });
    terminal = new TestTerminal('ANDROID');
    await withOwner((db) => terminal.enroll(db, { operatorId, eventId, mode: 'TOPUP_DESK', ca }));
    await terminal.issueToken(api.app.get(DeviceTokenService, { strict: false }));
    app = await createTestApp({ identity: idp, overrides });
  });
  afterAll(async () => {
    await app.close();
    await api.close();
  });

  const cashier = async (): Promise<TestPerson & { kc: string }> => {
    const person = await withOwner((db) =>
      idp.createPerson(db, {
        operatorId,
        roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: eventId }],
      }),
    );
    const { subject } = await identity.createMirror(person.userId);
    await identity.setPin(subject, PIN);
    await withOwner((db) =>
      idp.terminal.mirror(db, { userId: person.userId, subject }, operatorId),
    );
    return { ...person, kc: subject } as TestPerson & { kc: string };
  };
  /** Bloque le caissier : 5 PIN faux au guichet (même chemin que la production). */
  const block = async (person: TestPerson): Promise<void> => {
    for (let i = 0; i < 5; i += 1) {
      const res = await request(app.getHttpServer())
        .post('/v1/staff-sessions')
        .set(desk.headers)
        .set('Idempotency-Key', randomUUID())
        .send({ cashier_id: person.userId, pin: WRONG });
      expect(res.status).toBe(401);
    }
  };
  const session = (person: TestPerson, pin = PIN) =>
    request(app.getHttpServer())
      .post('/v1/staff-sessions')
      .set(desk.headers)
      .set('Idempotency-Key', randomUUID())
      .send({ cashier_id: person.userId, pin });
  const lockOf = (userId: string) =>
    withOwner(async (db) => {
      const { rows } = await db.query<{ failed_attempts: number; locked_until: Date | null }>(
        'SELECT failed_attempts, locked_until FROM staff_pin_lock WHERE user_id = $1',
        [userId],
      );
      return rows[0] ?? { failed_attempts: 0, locked_until: null };
    });
  const byPerson = async (caller: TestPerson, target: string, overrides = {}) => {
    const token = await idp.accessToken(caller.subject, overrides);
    return request(app.getHttpServer())
      .post(`/v1/cashiers/${target}/unlock`)
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', randomUUID());
  };
  const byDevice = (target: string, token?: string) =>
    terminal.request(
      api.baseUrl,
      api.tls.serverCaPem,
      { method: 'POST', path: `/cashiers/${target}/unlock`, idempotencyKey: terminal.seqKey() },
      token ? { headers: { 'x-approval-token': token } } : {},
    );

  it('ORGANIZER_ADMIN et SUPERVISOR de l événement : 204, compteur à zéro, PIN conservé, audit', async () => {
    for (const caller of [admin, supervisor]) {
      const target = await cashier();
      await block(target);
      expect((await lockOf(target.userId)).locked_until).not.toBeNull();
      expect((await session(target)).status).toBe(401);

      const res = await byPerson(caller, target.userId);
      expect(res.status).toBe(204);
      expect(await lockOf(target.userId)).toMatchObject({ failed_attempts: 0, locked_until: null });
      // Le PIN n'a pas changé : le même PIN rouvre une session.
      expect((await session(target)).status).toBe(201);
      const audit = await withOwner(
        async (db) =>
          (
            await db.query(
              `SELECT actor_id FROM audit_log WHERE object_id = $1 AND action = 'CASHIER_UNLOCKED'`,
              [target.userId],
            )
          ).rows,
      );
      expect(audit).toEqual([{ actor_id: caller.userId }]);
    }
  });

  it('le blocage de force brute du royaume est levé aussi', async () => {
    const target = await cashier();
    const account = identity.accounts.get(target.kc)!;
    account.failures = 7;
    expect((await byPerson(admin, target.userId)).status).toBe(204);
    expect(account.failures).toBe(0);
  });

  it('refus : personne bloquée elle-même, hors périmètre, inconnu (même 404), caissier, sans réauth', async () => {
    const target = await cashier();
    await block(target);
    // La personne bloquée (un CASHIER) n'a aucun droit de débloquer.
    expect((await byPerson(target, target.userId)).status).toBe(403);
    // Une personne qui est son propre superviseur ne se débloque pas non plus : même 404.
    const dual = await withOwner(async (db) => {
      const person = await idp.createPerson(db, {
        operatorId,
        roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: eventId }],
      });
      await db.query(
        `INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
         VALUES ($1, 'ORGANIZER_ADMIN', 'ORGANIZER', $2, $3)`,
        [person.userId, organizer, admin.userId],
      );
      return person;
    });
    const self = await byPerson(dual, dual.userId);
    const foreign = await byPerson(otherSupervisor, target.userId);
    const unknown = await byPerson(supervisor, randomUUID());
    for (const res of [self, foreign, unknown]) {
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('NOT_FOUND');
    }
    expect({ ...foreign.body, instance: undefined, request_id: undefined }).toEqual({
      ...unknown.body,
      instance: undefined,
      request_id: undefined,
    });
    // Authentification trop ancienne : 401 REAUTH_REQUIRED, rien débloqué.
    const old = Math.floor(Date.now() / 1000) - 3600;
    const stale = await byPerson(supervisor, target.userId, { auth_time: old });
    expect(stale.status).toBe(401);
    expect(stale.body.code).toBe('REAUTH_REQUIRED');
    expect((await lockOf(target.userId)).locked_until).not.toBeNull();
  });

  it('terminal : sans jeton 403 APPROVAL_REQUIRED, jeton invalide 403 APPROVAL_INVALID', async () => {
    const target = await cashier();
    await block(target);
    const none = await byDevice(target.userId);
    expect(none.status).toBe(403);
    expect(none.body.code).toBe('APPROVAL_REQUIRED');
    const bad = await byDevice(target.userId, 'pas.un.jeton');
    expect(bad.status).toBe(403);
    expect(bad.body.code).toBe('APPROVAL_INVALID');
    expect((await lockOf(target.userId)).locked_until).not.toBeNull();
  });

  const mirrors = new Map<string, string>();
  const approval = async (
    approver: TestPerson,
    target: string,
    over: { act?: string; deviceId?: string } = {},
  ): Promise<string> => {
    let subject = mirrors.get(approver.userId);
    if (!subject) {
      ({ subject } = await identity.createMirror(approver.userId));
      mirrors.set(approver.userId, subject);
    }
    const db = await ownerDb();
    try {
      return await issueApproval(idp.terminal, db, {
        approver: { userId: approver.userId, subject },
        operatorId,
        deviceId: over.deviceId ?? terminal.deviceId,
        act: over.act ?? 'unlockCashier',
        actHash: actHash('POST', `/v1/cashiers/${target}/unlock`, null),
      });
    } finally {
      await db.end();
    }
  };
  const ownerDb = async () => {
    const { Client } = await import('pg');
    const client = new Client({ connectionString: process.env.DATABASE_URL_OWNER });
    await client.connect();
    return client;
  };

  // ADR-367 : l'usage du jeton est inscrit avec le terminal appelant et AUCUNE session (guichet).
  it('terminal avec le jeton d un SUPERVISOR, sans aucune session : 204, usage unique, PIN conservé', async () => {
    const target = await cashier();
    await block(target);
    const token = await approval(supervisor, target.userId);
    expect((await byDevice(target.userId, token)).status).toBe(204);
    expect(await lockOf(target.userId)).toMatchObject({ failed_attempts: 0, locked_until: null });
    expect((await session(target)).status).toBe(201);
    const use = await withOwner(
      async (db) =>
        (
          await db.query(
            `SELECT caller_device_id, caller_vendor_session_id, caller_id, approver_id
               FROM approval_token_use WHERE target_id = $1`,
            [target.userId],
          )
        ).rows,
    );
    expect(use).toEqual([
      {
        caller_device_id: terminal.deviceId,
        caller_vendor_session_id: null,
        caller_id: null,
        approver_id: supervisor.userId,
      },
    ]);
    // Rejeu du même jeton : refusé (usage unique).
    expect((await byDevice(target.userId, token)).status).toBe(403);
  });

  it('terminal : jeton d un autre terminal, d une autre action ou d une autre cible : 403, rien débloqué', async () => {
    const target = await cashier();
    const other = await cashier();
    await block(target);
    await block(other);
    const foreignDevice = await approval(supervisor, target.userId, { deviceId: desk.deviceId });
    expect((await byDevice(target.userId, foreignDevice)).status).toBe(403);
    const wrongAct = await approval(supervisor, target.userId, { act: 'releaseMedia' });
    expect((await byDevice(target.userId, wrongAct)).status).toBe(403);
    const forOther = await approval(supervisor, other.userId);
    expect((await byDevice(target.userId, forOther)).status).toBe(403);
    expect((await lockOf(target.userId)).locked_until).not.toBeNull();
    expect((await lockOf(other.userId)).locked_until).not.toBeNull();
  });

  it('terminal : valideur ORGANIZER_ADMIN refusé (SUPERVISOR seul, OP-N336)', async () => {
    const target = await cashier();
    await block(target);
    const token = await approval(admin, target.userId);
    expect((await byDevice(target.userId, token)).status).toBe(403);
    expect((await lockOf(target.userId)).locked_until).not.toBeNull();
  });

  it('terminal : caissier d un autre événement : 404, même corps que inconnu', async () => {
    const foreign = await withOwner(async (db) => {
      const person = await idp.createPerson(db, {
        operatorId,
        roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: otherEventId }],
      });
      return person;
    });
    const token = await approval(supervisor, foreign.userId);
    const res = await byDevice(foreign.userId, token);
    expect(res.status).toBe(404);
  });
});
