// Intégration : `createApprovalToken` (mission E, WP10 ; interfaces.md §1.1 ; ADR-360, ADR-362, OP-N335, OP-N336).
// Le PIN du SUPERVISOR est vérifié par le faux royaume des terminaux (vrai jeton signé) ; l'essai est compté en base
// AVANT l'appel ; la liaison à l'action est écrite en base ; tout refus rend le même 403.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { TERMINAL_IDENTITY } from '../../../src/identity/staff-accounts/terminal-identity';
import { seedEventWithDevice } from '../../support/approval-event';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { createTestDevice, type TestDevice } from '../../support/fake-device';
import { FakeIdp, type TestPerson } from '../../support/fake-idp';
import { SigningTerminalIdentity } from '../../support/terminal-realm-tokens';
import { createOperators } from '../transverse/fixtures';

const PIN = '482915';
const HASH = 'a'.repeat(64);

describe('createApprovalToken', () => {
  let idp: FakeIdp;
  let identity: SigningTerminalIdentity;
  let app: INestApplication;
  let operatorId: string;
  let organizer: string;
  let eventId: string;
  let device: TestDevice;
  let otherDevice: TestDevice;
  let cashier: TestPerson;
  const grants: string[] = [];

  beforeAll(async () => {
    idp = await FakeIdp.create();
    identity = idp.terminal.identity();
    const ops = await createOperators();
    operatorId = ops.a;
    organizer = randomUUID();
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code) VALUES ($1, 'ORGANIZER', $2, 'Org', 'SN')`,
        [organizer, operatorId],
      );
      ({ eventId } = await seedEventWithDevice(db, operatorId, organizer));
      device = await createTestDevice(db, { operatorId, eventId, withAgreementKey: false });
      const other = await seedEventWithDevice(db, operatorId, organizer);
      otherDevice = await createTestDevice(db, {
        operatorId,
        eventId: other.eventId,
        withAgreementKey: false,
      });
      cashier = await idp.createPerson(db, {
        operatorId,
        roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: eventId }],
      });
    });
    app = await createTestApp({
      identity: idp,
      overrides: [{ provide: TERMINAL_IDENTITY, useValue: identity }],
    });
  });
  afterAll(async () => {
    await app.close();
  });

  /** Personne avec un compte miroir (identifiant de connexion = `app_user.id`) et le PIN `PIN`. */
  const staff = async (
    role: 'SUPERVISOR' | 'CASHIER' | 'ORGANIZER_ADMIN',
    status: 'ACTIVE' | 'DISABLED' = 'ACTIVE',
  ): Promise<TestPerson> => {
    const person = await withOwner((db) =>
      idp.createPerson(db, {
        operatorId,
        status,
        roles: [
          role === 'ORGANIZER_ADMIN'
            ? { role, scopeType: 'ORGANIZER', scopeId: organizer }
            : { role, scopeType: 'EVENT', scopeId: eventId },
        ],
      }),
    );
    const { subject } = await identity.createMirror(person.userId);
    await identity.setPin(subject, PIN);
    const mirrored = { userId: person.userId, subject };
    await withOwner((db) => idp.terminal.mirror(db, mirrored, operatorId));
    return { ...person, subject };
  };

  const post = (
    body: Record<string, unknown>,
    options: { device?: TestDevice; key?: string; session?: string } = {},
  ) => {
    let req = request(app.getHttpServer())
      .post('/v1/approval-tokens')
      .set((options.device ?? device).headers)
      .set('Idempotency-Key', options.key ?? randomUUID());
    if (options.session) req = req.set('X-Staff-Authorization', `Bearer ${options.session}`);
    return req.send(body);
  };
  const form = (approver: string, over: Record<string, unknown> = {}) => ({
    approver_id: approver,
    pin: PIN,
    operation_id: 'reversePayment',
    act_hash: HASH,
    ...over,
  });
  const attempts = (userId: string) =>
    withOwner(async (db) => {
      const { rows } = await db.query<{ failed_attempts: number }>(
        'SELECT failed_attempts FROM staff_pin_lock WHERE user_id = $1',
        [userId],
      );
      return rows[0]?.failed_attempts ?? 0;
    });

  it('SUPERVISOR du terminal : 201, jeton signé, liaison et audit en base, sans secret', async () => {
    const sup = await staff('SUPERVISOR');
    const res = await post(form(sup.userId));
    expect(res.status).toBe(201);
    const token = res.body.approval_token as string;
    const verified = await idp.verifier().verifyApproval(token);
    expect(verified.jti).toBe(identity.lastJti);
    expect(new Date(res.body.expires_at as string).getTime()).toBeLessThanOrEqual(
      Date.now() + 300_000,
    );
    const grant = await withOwner(
      async (db) =>
        (
          await db.query(
            'SELECT approver_id, device_id, caller_user_id, act, act_hash FROM approval_token_grant WHERE jti = $1',
            [verified.jti],
          )
        ).rows,
    );
    expect(grant).toEqual([
      {
        approver_id: sup.userId,
        device_id: device.deviceId,
        caller_user_id: null,
        act: 'reversePayment',
        act_hash: HASH,
      },
    ]);
    const audit = await withOwner(
      async (db) =>
        (
          await db.query(
            `SELECT approver_id, after::text AS after FROM audit_log WHERE action = 'APPROVAL_TOKEN_ISSUED' AND object_id = $1`,
            [verified.jti],
          )
        ).rows,
    );
    expect(audit).toHaveLength(1);
    expect(audit[0].approver_id).toBe(sup.userId);
    expect(audit[0].after).toContain(HASH.slice(0, 8));
    expect(audit[0].after).not.toContain(HASH);
    expect(audit[0].after).not.toContain(token);
    expect(audit[0].after).not.toContain(PIN);
    expect(await attempts(sup.userId)).toBe(0); // PIN juste : compteur remis à zéro
    grants.push(token);
  });

  it('achat « Autre » (`createDeskTopup`, ADR-351) : jeton émis et lié à cette opération', async () => {
    const sup = await staff('SUPERVISOR');
    const res = await post(form(sup.userId, { operation_id: 'createDeskTopup' }));
    expect(res.status).toBe(201);
    const { rows } = await withOwner((db) =>
      db.query('SELECT act FROM approval_token_grant WHERE jti = $1', [identity.lastJti]),
    );
    expect(rows).toEqual([{ act: 'createDeskTopup' }]);
  });

  it('réponse transitoire : ni jeton ni PIN dans l’idempotence, renvoi de la clé → 409', async () => {
    const sup = await staff('SUPERVISOR');
    const key = randomUUID();
    const first = await post(form(sup.userId), { key });
    expect(first.status).toBe(201);
    const dump = await withOwner(async (db) =>
      (await db.query('SELECT t::text AS t FROM api_idempotency t')).rows.map((r) => r.t).join(''),
    );
    expect(dump).not.toContain(first.body.approval_token);
    // Sans les fractions de seconde des horodatages : elles peuvent valoir le PIN par hasard.
    expect(dump.replace(/(:\d{2})\.\d{1,6}(?=\+)/g, '$1')).not.toContain(PIN);
    const replay = await post(form(sup.userId), { key });
    expect(replay.status).toBe(409);
    expect(replay.text).not.toContain(first.body.approval_token);
  });

  it('session du caissier : la personne connectée est enregistrée comme appelante', async () => {
    const sup = await staff('SUPERVISOR');
    const jti = randomUUID();
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [operatorId]);
      await db.query(
        `SELECT staff_session_open($1, $2, $3, clock_timestamp() + interval '1 hour')`,
        [jti, cashier.userId, device.deviceId],
      );
    });
    const session = await idp.terminal.sessionToken({ subject: cashier.subject, jti });
    const res = await post(form(sup.userId), { session });
    expect(res.status).toBe(201);
    const rows = await withOwner(
      async (db) =>
        (
          await db.query('SELECT caller_user_id FROM approval_token_grant WHERE jti = $1', [
            identity.lastJti,
          ])
        ).rows,
    );
    expect(rows).toEqual([{ caller_user_id: cashier.userId }]);
    // Session d'un autre terminal, ou jeton du royaume cashless : 401, rien d'émis.
    expect((await post(form(sup.userId), { session, device: otherDevice })).status).toBe(401);
    expect((await post(form(sup.userId), { session: cashier.token })).status).toBe(401);
  });

  describe('refus : toujours le même 403 APPROVAL_INVALID', () => {
    const expectInvalid = (res: request.Response) => {
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('APPROVAL_INVALID');
      return {
        status: res.status,
        code: res.body.code,
        title: res.body.title,
        detail: res.body.detail,
      };
    };

    it('PIN faux, valideur sans droit, compte désactivé, opération hors liste, hors événement, inconnu', async () => {
      const sup = await staff('SUPERVISOR');
      const bodies = [
        expectInvalid(await post(form(sup.userId, { pin: '111111' }))),
        expectInvalid(await post(form((await staff('CASHIER')).userId))),
        expectInvalid(await post(form((await staff('ORGANIZER_ADMIN')).userId))),
        expectInvalid(await post(form((await staff('SUPERVISOR', 'DISABLED')).userId))),
        expectInvalid(await post(form(sup.userId, { operation_id: 'refundDeposit' }))),
        expectInvalid(await post(form(sup.userId), { device: otherDevice })),
        expectInvalid(await post(form(randomUUID()))),
      ];
      for (const body of bodies) expect(body).toEqual(bodies[0]);
    });

    it('5 PIN faux : verrouillé 15 min, le bon PIN est refusé aussi, essai non compté ensuite', async () => {
      const sup = await staff('SUPERVISOR');
      for (let i = 0; i < 5; i += 1) expectInvalid(await post(form(sup.userId, { pin: '111111' })));
      expect(await attempts(sup.userId)).toBe(5);
      expectInvalid(await post(form(sup.userId)));
      expect(await attempts(sup.userId)).toBe(5);
      const lock = await withOwner(
        async (db) =>
          (
            await db.query<{ minutes: number }>(
              `SELECT extract(epoch FROM locked_until - clock_timestamp()) / 60 AS minutes FROM staff_pin_lock WHERE user_id = $1`,
              [sup.userId],
            )
          ).rows[0]!.minutes,
      );
      expect(Number(lock)).toBeGreaterThan(14);
      expect(Number(lock)).toBeLessThanOrEqual(15);
    });

    it('20 essais parallèles : jamais plus de 5 appels au serveur d’identité', async () => {
      const sup = await staff('SUPERVISOR');
      const before = identity.grantCalls;
      const results = await Promise.all(
        Array.from({ length: 20 }, () => post(form(sup.userId, { pin: '111111' }))),
      );
      for (const res of results) expect(res.status).toBe(403);
      expect(identity.grantCalls - before).toBeLessThanOrEqual(5);
      expect(await attempts(sup.userId)).toBe(5);
    });

    it('jeton rendu par le royaume cashless (autre émetteur et clés) : refusé', async () => {
      const sup = await staff('SUPERVISOR');
      const forged = await idp.sign(
        { aud: idp.config.approvalAudience, jti: randomUUID() },
        sup.subject,
        120,
      );
      identity.forceToken = forged;
      try {
        expectInvalid(await post(form(sup.userId)));
      } finally {
        identity.forceToken = null;
      }
    });
  });

  it('serveur d’identité indisponible : 503, mais l’essai est déjà compté en base', async () => {
    const sup = await staff('SUPERVISOR');
    identity.behavior = 'UNAVAILABLE';
    try {
      const res = await post(form(sup.userId));
      expect(res.status).toBe(503);
    } finally {
      identity.behavior = 'OK';
    }
    expect(await attempts(sup.userId)).toBe(1);
  });

  it('forme : 422 sans écho du PIN', async () => {
    const sup = await staff('SUPERVISOR');
    const cases: Array<Record<string, unknown>> = [
      form(sup.userId, { pin: '12345' }),
      form(sup.userId, { pin: 'abcdef' }),
      form(sup.userId, { act_hash: 'xyz' }),
      form('pas-un-uuid'),
      { ...form(sup.userId), extra: 1 },
    ];
    for (const body of cases) {
      const res = await post(body);
      expect(res.status).toBe(422);
      expect(res.text).not.toContain('12345');
      expect(res.text).not.toContain('abcdef');
    }
    expect(await attempts(sup.userId)).toBe(0);
  });
});
