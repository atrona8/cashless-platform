// `POST /vendors/{vendor_id}/unlock` (`unlockVendor`, mission E, WP09 ; FR-014, ADR-362, ADR-363, OP-N336).
// Lève le blocage SANS toucher à `pin_hash`. Personne : MERCHANT_ADMIN du commerçant, ou SUPERVISOR actif d'un
// événement non clos de l'organisateur parent du commerçant (authentification récente exigée) ; terminal :
// `X-Approval-Token` obligatoire, lié en base à l'action, valideur SUPERVISOR seul, usage unique. Hors périmètre
// et vendeur inconnu : même 404.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { actHash } from '../../../src/approval/onsite/act-hash';
import { TERMINAL_IDENTITY } from '../../../src/identity/staff-accounts/terminal-identity';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows } from '../../support/media-fixtures';
import { createVendorWorld, type VendorWorld } from './vendor-fixtures';
import type { TestTerminal } from '../../support/test-terminal';

jest.setTimeout(240_000);

const OLD = '735194';
const SUP_PIN = '482915';

describe('Déblocage du vendeur (WP09)', () => {
  let v: VendorWorld;
  let supervisor: TestPerson;
  let otherSupervisor: TestPerson;
  let identity: ReturnType<VendorWorld['w']['idp']['terminal']['identity']>;
  const identityOf = () => identity;

  const locked = async (merchantId?: string) => {
    const id = await v.vendor({ pin: OLD, ...(merchantId ? { merchantId } : {}) });
    await withOwner((db) =>
      db.query('UPDATE vendor SET failed_attempts = 5, locked_at = now() WHERE id = $1', [id]),
    );
    return id;
  };
  const state = async (id: string) =>
    (
      await ownerRows<{ pin_hash: string; failed_attempts: number; locked: boolean }>(
        `SELECT pin_hash, failed_attempts, locked_at IS NOT NULL AS locked FROM vendor WHERE id = $1`,
        [id],
      )
    )[0]!;
  const unlock = (token: string, id: string, key = randomUUID()) =>
    request(v.app.getHttpServer())
      .post(`/v1/vendors/${id}/unlock`)
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', key);
  const staff = async (role: 'SUPERVISOR' | 'ORGANIZER_ADMIN') => {
    const person = await withOwner((db) =>
      v.w.idp.createPerson(db, {
        operatorId: v.w.ops.a,
        roles: [
          role === 'SUPERVISOR'
            ? { role, scopeType: 'EVENT', scopeId: v.w.ids.eventA }
            : { role, scopeType: 'ORGANIZER', scopeId: v.w.ids.organizerA },
        ],
      }),
    );
    const { subject } = await identityOf().createMirror(person.userId);
    await identityOf().setPin(subject, SUP_PIN);
    await withOwner((db) =>
      v.w.idp.terminal.mirror(db, { userId: person.userId, subject }, v.w.ops.a),
    );
    return person;
  };
  /** Terminal avec un vendeur connecté (l'appelant sur le terminal). */
  const terminal = async (): Promise<TestTerminal> => {
    const t = await v.enrolled();
    const caller = await v.vendor({ pin: OLD });
    expect((await v.post(t, '/vendor-sessions', { vendor_id: caller, pin: OLD })).status).toBe(201);
    return t;
  };
  const approval = async (
    t: TestTerminal,
    approver: TestPerson,
    target: string,
    op = 'unlockVendor',
  ) => {
    const res = await v.post(t, '/approval-tokens', {
      approver_id: approver.userId,
      pin: SUP_PIN,
      operation_id: op,
      act_hash: actHash('POST', `/v1/vendors/${target}/unlock`, null),
    });
    expect(res.status).toBe(201);
    return res.body.approval_token as string;
  };
  const termUnlock = (t: TestTerminal, id: string, token?: string) =>
    t.request(
      v.api.baseUrl,
      v.api.tls.serverCaPem,
      { method: 'POST', path: `/vendors/${id}/unlock`, idempotencyKey: t.seqKey() },
      token ? { headers: { 'X-Approval-Token': token } } : {},
    );

  beforeAll(async () => {
    v = await createVendorWorld((w) => {
      identity = w.idp.terminal.identity();
      return [{ provide: TERMINAL_IDENTITY, useValue: identity }];
    });
    // Le commerçant de posA est un commerçant de l'organisateur de l'événement A (party.parent_id).
    await withOwner((db) =>
      db.query('UPDATE party SET parent_id = $2 WHERE id = $1', [
        v.posA.merchantId,
        v.w.ids.organizerA,
      ]),
    );
    // Le commerçant de posB dépend d'un AUTRE organisateur du prestataire (un commerçant a toujours un parent, 0131).
    await withOwner(async (db) => {
      const other = randomUUID();
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name) VALUES ($1, 'ORGANIZER', $2, 'Autre organisateur')`,
        [other, v.w.ops.a],
      );
      await db.query('UPDATE party SET parent_id = $2 WHERE id = $1', [v.posB.merchantId, other]);
    });
    supervisor = await staff('SUPERVISOR');
    // SUPERVISOR d'un autre événement (autre organisateur) : hors périmètre du commerçant.
    otherSupervisor = await withOwner((db) =>
      v.w.idp.createPerson(db, {
        operatorId: v.w.ops.a,
        roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: v.w.ids.eventA }],
      }),
    );
  });
  afterAll(async () => {
    await v?.close();
  });

  it('MERCHANT_ADMIN : 200, blocage levé, pin_hash INTACT, audit VENDOR_UNLOCKED sans PIN', async () => {
    const id = await locked();
    const before = await state(id);
    expect(before.locked).toBe(true);
    const res = await unlock(v.merchantAdminA.token, id);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ vendor_id: id, locked: false });
    expect(res.text).not.toMatch(/pin/);
    expect(await state(id)).toEqual({
      pin_hash: before.pin_hash,
      failed_attempts: 0,
      locked: false,
    });
    const audit = await ownerRows<{ actor_id: string | null; text: string }>(
      `SELECT actor_id, row_to_json(a)::text AS text FROM audit_log a
        WHERE object_id = $1 AND action = 'VENDOR_UNLOCKED'`,
      [id],
    );
    expect(audit.map((a) => a.actor_id)).toEqual([v.merchantAdminA.userId]);
    expect(audit[0]!.text).not.toMatch(/argon2|735194/);
  });

  it('SUPERVISOR d’un événement non clos de l’organisateur parent (ADR-363) : 200 ; la voie exige une authentification récente', async () => {
    const id = await locked();
    const stale = await v.w.idp.accessToken(supervisor.subject, {
      auth_time: Math.floor(Date.now() / 1000) - 1000,
    });
    const old = await unlock(stale, id);
    expect([old.status, old.body.code]).toEqual([401, 'REAUTH_REQUIRED']);
    expect((await state(id)).locked).toBe(true);
    const ok = await unlock(supervisor.token, id);
    expect(ok.status).toBe(200);
    expect((await state(id)).locked).toBe(false);
  });

  it('hors périmètre et vendeur inconnu : même 404 ; commerçant d’un autre organisateur : refusé', async () => {
    const foreign = await locked(v.posB.merchantId);
    const unknown = await unlock(v.merchantAdminA.token, randomUUID());
    expect(unknown.status).toBe(404);
    const strip = (b: Record<string, unknown>) => {
      const { instance: _i, request_id: _r, ...rest } = b;
      return JSON.stringify(rest);
    };
    // posB dépend d'un autre organisateur : ni le MERCHANT_ADMIN d'ailleurs, ni un SUPERVISOR n'y touchent.
    for (const token of [v.merchantAdminA.token, supervisor.token, otherSupervisor.token]) {
      const res = await unlock(token, foreign);
      expect(res.status).toBe(404);
      expect(strip(res.body)).toBe(strip(unknown.body));
    }
    expect((await state(foreign)).locked).toBe(true);
    // Rôle sans droit : un CASHIER est refusé (403).
    expect((await unlock(v.w.cashierA.token, foreign)).status).toBe(403);
  });

  it('terminal : sans jeton 403 APPROVAL_REQUIRED ; avec jeton d’un SUPERVISOR 200, pin_hash intact ; jeton rejoué refusé', async () => {
    const t = await terminal();
    const id = await locked();
    const none = await termUnlock(t, id);
    expect([none.status, none.body.code]).toEqual([403, 'APPROVAL_REQUIRED']);
    expect((await state(id)).locked).toBe(true);
    const token = await approval(t, supervisor, id);
    const before = await state(id);
    const ok = await termUnlock(t, id, token);
    expect(ok.status).toBe(200);
    expect(await state(id)).toEqual({
      pin_hash: before.pin_hash,
      failed_attempts: 0,
      locked: false,
    });
    const again = await locked();
    const replay = await termUnlock(t, again, token);
    expect([replay.status, replay.body.code]).toEqual([403, 'APPROVAL_INVALID']);
    expect((await state(again)).locked).toBe(true);
  });

  it('terminal : jeton d’une autre action, d’un autre vendeur ou d’un ORGANIZER_ADMIN refusé (APPROVAL_INVALID)', async () => {
    const t = await terminal();
    const id = await locked();
    const other = await locked();
    const forOther = await approval(t, supervisor, other);
    const wrongAct = await approval(t, supervisor, id, 'reversePayment');
    const organizer = await staff('ORGANIZER_ADMIN');
    const refusedByRole = await v.post(t, '/approval-tokens', {
      approver_id: organizer.userId,
      pin: SUP_PIN,
      operation_id: 'unlockVendor',
      act_hash: actHash('POST', `/v1/vendors/${id}/unlock`, null),
    });
    expect([refusedByRole.status, refusedByRole.body.code]).toEqual([403, 'APPROVAL_INVALID']);
    for (const token of [forOther, wrongAct]) {
      const res = await termUnlock(t, id, token);
      expect([res.status, res.body.code]).toEqual([403, 'APPROVAL_INVALID']);
    }
    expect((await state(id)).locked).toBe(true);
    expect((await state(other)).locked).toBe(true);
  });

  it('terminal SANS session de vendeur (ADR-367) : 200, usage inséré avec le terminal et une session NULL ; jeton d’un autre terminal refusé', async () => {
    const t = await v.enrolled();
    const other = await v.enrolled();
    expect(
      await ownerRows('SELECT 1 FROM vendor_session WHERE device_id = $1', [t.deviceId]),
    ).toEqual([]);
    const id = await locked();
    const foreign = await locked();
    const wrongAct = await locked();
    const token = await approval(t, supervisor, id);
    // Jeton émis à `other`, présenté par `t` : refusé (liaison au terminal).
    const stolen = await approval(other, supervisor, foreign);
    const refusedTerminal = await termUnlock(t, foreign, stolen);
    expect([refusedTerminal.status, refusedTerminal.body.code]).toEqual([403, 'APPROVAL_INVALID']);
    // Jeton d'une autre action : refusé.
    const refusedAct = await termUnlock(
      t,
      wrongAct,
      await approval(t, supervisor, wrongAct, 'reversePayment'),
    );
    expect([refusedAct.status, refusedAct.body.code]).toEqual([403, 'APPROVAL_INVALID']);
    const before = await state(id);
    const ok = await termUnlock(t, id, token);
    expect(ok.status).toBe(200);
    expect(await state(id)).toEqual({
      pin_hash: before.pin_hash,
      failed_attempts: 0,
      locked: false,
    });
    const uses = await ownerRows<{
      caller_device_id: string;
      caller_vendor_session_id: string | null;
    }>(
      `SELECT caller_device_id, caller_vendor_session_id FROM approval_token_use
        WHERE operation_id = 'unlockVendor' AND target_id = $1`,
      [id],
    );
    expect(uses).toEqual([{ caller_device_id: t.deviceId, caller_vendor_session_id: null }]);
    expect((await state(foreign)).locked).toBe(true);
    expect((await state(wrongAct)).locked).toBe(true);
  });
});
