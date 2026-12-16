// `POST /cashiers/{cashier_id}/activate` (`activateCashier`, mission E, WP07 ; récit 5, FR-009,
// FR-010, NFR-001,
// NFR-002) et renvoi de l'accès (`resendCashierAccess`, E9, ADR-365, ADR-366). Terminal de guichet
// réel (trois
// preuves, HTTPS) ; royaume des terminaux : le faux (`FakeTerminalIdentity`), jamais un Keycloak.
import { randomUUID } from 'node:crypto';
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { StaffMirror } from '../../../src/identity/cashier-access/staff-mirror';
import { ProblemException } from '../../../src/errors/problem';
import { FakeDeviceCa } from '../../../src/device-ca/fake-device-ca';
import { DeviceTokenService } from '../../../src/device-tokens/device-token.service';
import {
  FakeTerminalIdentity,
  TERMINAL_IDENTITY,
} from '../../../src/identity/staff-accounts/terminal-identity';
import { createTestApp, startHttpsApp, type HttpsTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';
import type { TestPerson } from '../../support/fake-idp';
import { TestTerminal } from '../../support/test-terminal';

jest.setTimeout(300_000);

const PIN = '314159';
const WRONG = '00000001';

describe('Activation du caissier (WP07)', () => {
  let w: MediaWorld;
  let api: HttpsTestApp;
  let app: INestApplication;
  let identity: FakeTerminalIdentity;
  let desk: TestTerminal;
  let otherOrganizerCashier: TestPerson;
  let otherOrganizerAdmin: TestPerson;
  const chunks: string[] = [];

  const person = (role: 'CASHIER' | 'SUPERVISOR' = 'CASHIER') =>
    withOwner((db) =>
      w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role, scopeType: 'EVENT', scopeId: w.ids.eventA }],
      }),
    );
  const issue = (userId: string, token = w.organizerAdminA.token, key = randomUUID()) =>
    request(app.getHttpServer())
      .post(`/v1/operators/${w.ops.a}/users/${userId}/cashier-access`)
      .set({ Authorization: `Bearer ${token}`, 'Idempotency-Key': key });
  const activate = (
    userId: string,
    body: Record<string, unknown>,
    key = randomUUID(),
    terminal = desk,
  ) =>
    terminal.request(api.baseUrl, api.tls.serverCaPem, {
      method: 'POST',
      path: `/cashiers/${userId}/activate`,
      body,
      idempotencyKey: key,
    });
  const code = (userId: string) =>
    ownerRows<{ attempts: number; used_at: Date | null; cancelled_at: Date | null; id: string }>(
      `SELECT id, attempts, used_at, cancelled_at FROM cashier_activation_code
        WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [userId],
    ).then((rows) => rows[0]!);
  const mirror = (userId: string) =>
    ownerRows<{ kc_subject: string; pin_set: boolean }>(
      'SELECT kc_subject, pin_set FROM staff_mirror_account WHERE user_id = $1',
      [userId],
    ).then((rows) => rows[0]);
  /** Personne avec un code émis par l'organisateur : `{ userId, code }`. */
  const issued = async (role: 'CASHIER' | 'SUPERVISOR' = 'CASHIER') => {
    const p = await person(role);
    const res = await issue(p.userId);
    expect(res.status).toBe(201);
    return { userId: p.userId, code: res.body.code as string };
  };

  beforeAll(async () => {
    w = await createMediaWorld();
    identity = new FakeTerminalIdentity();
    const overrides = [{ provide: TERMINAL_IDENTITY, useValue: identity }];
    await withOwner(async (db) => {
      const organizer = randomUUID();
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
         VALUES ($1, 'ORGANIZER', $2, 'Organisateur W7', 'SN')`,
        [organizer, w.ops.a],
      );
      otherOrganizerAdmin = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: organizer }],
      });
      otherOrganizerCashier = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'CASHIER', scopeType: 'ORGANIZER', scopeId: organizer }],
      });
    });
    app = await createTestApp({ identity: w.idp, overrides });
    api = await startHttpsApp(undefined, { identity: w.idp, overrides });
    const ca = await FakeDeviceCa.fromFiles({
      certFile: api.tls.deviceCaCertFile,
      keyFile: api.tls.deviceCaFakeKeyFile,
    });
    desk = await withOwner((db) =>
      new TestTerminal().enroll(db, {
        operatorId: w.ops.a,
        eventId: w.ids.eventA,
        posId: null,
        mode: 'TOPUP_DESK',
        ca,
      }),
    );
    await desk.issueToken(api.app.get(DeviceTokenService, { strict: false }));
    for (const name of ['stdout', 'stderr'] as const) {
      const original = process[name].write.bind(process[name]);
      process[name].write = ((chunk: unknown, ...rest: unknown[]) => {
        chunks.push(String(chunk));
        return (original as (...args: unknown[]) => boolean)(chunk, ...rest);
      }) as typeof process.stdout.write;
    }
  });
  afterAll(async () => {
    await app?.close();
    await api?.close();
  });

  it('code bon : 204, PIN posé, code consommé, miroir pin_set, audit sans secret', async () => {
    const { userId, code: c } = await issued();
    const m0 = await mirror(userId);
    expect(m0?.pin_set).toBe(false);
    expect(identity.accounts.get(m0!.kc_subject)?.username).toBe(userId);
    const key = randomUUID();
    const res = await activate(userId, { code: c, pin: PIN }, key);
    expect(res.status).toBe(204);
    expect(identity.accounts.get(m0!.kc_subject)?.pin).toBe(PIN);
    const row = await code(userId);
    expect(row.used_at).not.toBeNull();
    expect((await mirror(userId))?.pin_set).toBe(true);
    // Rejeu de la même clé : 409, jamais de second effet.
    expect((await activate(userId, { code: c, pin: PIN }, key)).status).toBe(409);
    // Ni code ni PIN dans l'audit, l'idempotence, les journaux.
    const audit = await ownerRows<{ n: string }>(
      `SELECT count(*)::text AS n FROM audit_log WHERE operator_id = $1
          AND (coalesce(before::text,'') || coalesce(after::text,'') || coalesce(object_id,'')
               || coalesce(origin,''))
              LIKE ANY ($2)`,
      [w.ops.a, [`%${c}%`, `%${PIN}%`]],
    );
    expect(Number(audit[0]!.n)).toBe(0);
    expect(
      await ownerRows(
        `SELECT 1 FROM audit_log WHERE action = 'CASHIER_ACTIVATED' AND object_id = $1`,
        [userId],
      ),
    ).toHaveLength(1);
    const idem = await ownerRows<{ row: string }>(
      `SELECT (coalesce(response_body::text,'') || coalesce(response_headers::text,'')) AS row
         FROM api_idempotency WHERE idempotency_key = $1`,
      [key],
    );
    expect(idem[0]!.row).not.toContain(c);
    expect(idem[0]!.row).not.toContain(PIN);
    const logs = chunks.join('\n');
    expect(logs).not.toContain(c);
    expect(logs).not.toContain(`"pin":"${PIN}"`);
    // Code consommé : inutilisable une seconde fois, même corps de refus.
    expect((await activate(userId, { code: c, pin: '271828' })).status).toBe(401);
  });

  it('superviseur : code émis, miroir, activation, le renvoi retire le PIN', async () => {
    const sup = await issued('SUPERVISOR');
    const other = await issued();
    const m0 = (await mirror(sup.userId))!;
    expect(m0.pin_set).toBe(false);
    expect((await activate(other.userId, { code: sup.code, pin: PIN })).status).toBe(401);
    expect((await activate(sup.userId, { code: sup.code, pin: PIN })).status).toBe(204);
    expect(identity.accounts.get(m0.kc_subject)?.pin).toBe(PIN);
    expect((await mirror(sup.userId))?.pin_set).toBe(true);
    const { rows } = await withOwner((db) =>
      db.query<{ id: string }>(
        `INSERT INTO staff_session (jti, operator_id, user_id, device_id, expires_at)
         VALUES ($1, $2, $3, $4, clock_timestamp() + interval '1 hour') RETURNING id`,
        [`jti-${randomUUID()}`, w.ops.a, sup.userId, desk.deviceId],
      ),
    );
    expect((await issue(sup.userId)).status).toBe(201);
    expect(identity.accounts.get(m0.kc_subject)?.pin).toBeNull();
    expect((await mirror(sup.userId))?.pin_set).toBe(false);
    const session = await ownerRows<{ revoked_reason: string | null }>(
      'SELECT revoked_reason FROM staff_session WHERE id = $1',
      [rows[0]!.id],
    );
    expect(session[0]!.revoked_reason).toBe('ACCESS_RESENT');
  });

  it('deux activations concurrentes, bon code : une réussit, son PIN reste valide', async () => {
    for (let round = 0; round < 3; round += 1) {
      const { userId, code: c } = await issued();
      const [r1, r2] = await Promise.all([
        activate(userId, { code: c, pin: '314159' }),
        activate(userId, { code: c, pin: '271828' }),
      ]);
      expect([r1.status, r2.status].sort()).toEqual([204, 401]);
      const winnerPin = r1.status === 204 ? '314159' : '271828';
      const m = (await mirror(userId))!;
      expect(m.pin_set).toBe(true);
      expect(identity.accounts.get(m.kc_subject)?.pin).toBe(winnerPin);
      expect((await code(userId)).used_at).not.toBeNull();
    }
  });

  it('5 codes faux puis le bon : 401 au 6e (code épuisé), PIN jamais posé', async () => {
    const { userId, code: c } = await issued();
    for (let i = 0; i < 5; i += 1)
      expect((await activate(userId, { code: WRONG, pin: PIN })).status).toBe(401);
    expect((await code(userId)).attempts).toBe(5);
    const sixth = await activate(userId, { code: c, pin: PIN });
    expect(sixth.status).toBe(401);
    expect(sixth.body.code).toBe('ACTIVATION_CODE_INVALID');
    expect((await code(userId)).attempts).toBe(5);
    expect(identity.accounts.get((await mirror(userId))!.kc_subject)?.pin).toBeNull();
  });

  it('72 h écoulées : même 401', async () => {
    const { userId, code: c } = await issued();
    await ownerRows(
      `UPDATE cashier_activation_code SET expires_at = clock_timestamp() - interval '1 second',
              created_at = clock_timestamp() - interval '73 hours' WHERE user_id = $1`,
      [userId],
    ).catch(() => undefined);
    const wrong = await activate(randomUUID(), { code: WRONG, pin: PIN });
    const res = await activate(userId, { code: c, pin: PIN });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('ACTIVATION_CODE_INVALID');
    const strip = ({ instance: _i, request_id: _r, ...rest }: Record<string, unknown>) => rest;
    expect(strip(res.body)).toEqual(strip(wrong.body));
  });

  it('123456 : 422 PIN_TOO_WEAK sans consommer d’essai', async () => {
    const { userId, code: c } = await issued();
    const res = await activate(userId, { code: c, pin: '123456' });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('PIN_TOO_WEAK');
    expect(JSON.stringify(res.body)).not.toContain('123456');
    expect((await code(userId)).attempts).toBe(0);
  });

  it('refus uniforme : code faux, inconnu, autre événement, désactivé : même corps', async () => {
    const { userId, code: c } = await issued();
    const other = await issue(otherOrganizerCashier.userId, otherOrganizerAdmin.token);
    expect(other.status).toBe(201);
    const disabled = await issued();
    await ownerRows(
      `UPDATE app_user SET status = 'DISABLED', disabled_at = clock_timestamp() WHERE id = $1`,
      [disabled.userId],
    );
    const cases = await Promise.all([
      activate(userId, { code: WRONG, pin: PIN }),
      activate(randomUUID(), { code: c, pin: PIN }),
      activate(otherOrganizerCashier.userId, { code: other.body.code, pin: PIN }),
      activate(disabled.userId, { code: disabled.code, pin: PIN }),
    ]);
    const strip = ({ instance: _i, request_id: _r, ...rest }: Record<string, unknown>) => rest;
    for (const res of cases) {
      expect(res.status).toBe(401);
      expect(strip(res.body)).toEqual(strip(cases[0]!.body));
    }
    expect(cases[0]!.body.code).toBe('ACTIVATION_CODE_INVALID');
  });

  it('20 essais parallèles : 5 comptés, 0 dépassement, le bon code ne passe plus', async () => {
    const { userId, code: c } = await issued();
    const results = await Promise.all(
      Array.from({ length: 20 }, () => activate(userId, { code: WRONG, pin: PIN })),
    );
    expect(results.every((r) => r.status === 401)).toBe(true);
    const row = await code(userId);
    expect(row.attempts).toBe(5);
    expect(row.used_at).toBeNull();
    expect((await activate(userId, { code: c, pin: PIN })).status).toBe(401);
    expect((await code(userId)).attempts).toBe(5);
  });

  it('comparaison d’empreintes à temps constant, recherche par personne', () => {
    const source = readFileSync(
      join(__dirname, '../../../src/identity/cashier-access/activate.service.ts'),
      'utf8',
    ).replace(/\/\/.*$/gm, '');
    expect(source).toContain('timingSafeEqual(expected, computed)');
    expect(source).toContain('cashier_code_attempt($1::uuid)');
    expect(source).not.toMatch(/WHERE[^;]*code_hmac\s*=/);
  });

  it('NFR-001 : écart médian < 20 ms, code absent d’une personne connue ou inconnue', async () => {
    if (process.env.SKIP_LATENCY === '1') return;
    const p = await person();
    const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
    const time = async (userId: string) => {
      const t0 = process.hrtime.bigint();
      await activate(userId, { code: WRONG, pin: PIN });
      return Number(process.hrtime.bigint() - t0) / 1e6;
    };
    const known: number[] = [];
    const unknown: number[] = [];
    for (let i = 0; i < 50; i += 1) {
      known.push(await time(p.userId));
      unknown.push(await time(randomUUID()));
    }
    expect(Math.abs(median(known) - median(unknown))).toBeLessThan(20);
  });

  it('renvoi de l’accès : retire le PIN, annule le code, ferme les sessions ', async () => {
    const { userId, code: c } = await issued();
    expect((await activate(userId, { code: c, pin: PIN })).status).toBe(204);
    const subject = (await mirror(userId))!.kc_subject;
    const { rows } = await withOwner((db) =>
      db.query<{ id: string }>(
        `INSERT INTO staff_session (jti, operator_id, user_id, device_id, expires_at)
         VALUES ($1, $2, $3, $4, clock_timestamp() + interval '1 hour') RETURNING id`,
        [`jti-${randomUUID()}`, w.ops.a, userId, desk.deviceId],
      ),
    );
    const resend = await issue(userId);
    expect(resend.status).toBe(201);
    expect(resend.body.code).not.toBe(c);
    expect(identity.accounts.get(subject)?.pin).toBeNull();
    expect((await mirror(userId))?.pin_set).toBe(false);
    const session = await ownerRows<{ revoked_reason: string | null }>(
      'SELECT revoked_reason FROM staff_session WHERE id = $1',
      [rows[0]!.id],
    );
    expect(session[0]!.revoked_reason).toBe('ACCESS_RESENT');
    // L'ancien code (consommé) et le nouveau : seul le nouveau est ouvert.
    expect((await activate(userId, { code: c, pin: PIN })).status).toBe(401);
  });

  it('royaume indisponible au renvoi : 503, rien n’est émis, le PIN reste', async () => {
    const { userId, code: c } = await issued();
    expect((await activate(userId, { code: c, pin: PIN })).status).toBe(204);
    const subject = (await mirror(userId))!.kc_subject;
    const before = await code(userId);
    identity.behavior = 'UNAVAILABLE';
    try {
      expect((await issue(userId)).status).toBe(503);
    } finally {
      identity.behavior = 'OK';
    }
    expect((await code(userId)).id).toBe(before.id);
    expect(identity.accounts.get(subject)?.pin).toBe(PIN);
  });

  it('compte orphelin du royaume (créé, base sans miroir) : 409 puis recherche exacte, miroir enregistré, aucun doublon (RISK-1)', async () => {
    const target = await person();
    const { subject: orphan } = await identity.createMirror(target.userId);
    const accountsBefore = identity.accounts.size;
    const search = jest.spyOn(identity, 'findMirrorSubject');
    try {
      expect((await issue(target.userId)).status).toBe(201);
      expect(search).toHaveBeenCalledWith(target.userId);
    } finally {
      search.mockRestore();
    }
    expect((await mirror(target.userId))?.kc_subject).toBe(orphan);
    expect(identity.accounts.size).toBe(accountsBefore);
  });

  it('miroir : une erreur d’enregistrement n’est jamais avalée ; orphelin introuvable : erreur, sans donnée personnelle', async () => {
    const userId = randomUUID();
    const stub = (fail: boolean) => ({
      query: jest.fn((sql: string) =>
        sql.includes('staff_mirror_subject')
          ? Promise.resolve({ rows: [{ subject: null }] })
          : fail
            ? Promise.reject(new Error('base indisponible'))
            : Promise.resolve({ rows: [] }),
      ),
    });
    const mirrorService = new StaffMirror(identity);
    await expect(mirrorService.ensure(stub(true) as never, userId, false)).rejects.toThrow(
      'base indisponible',
    );
    // 409 puis recherche sans résultat : erreur remontée (jamais `null`), journal sans identifiant.
    // Le compte du royaume existe maintenant (créé par l'essai ci-dessus, base en échec) : c'est l'orphelin.
    const search = jest.spyOn(identity, 'findMirrorSubject').mockResolvedValue(null);
    const lines: string[] = [];
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation((m: unknown) => {
      lines.push(String(m));
    });
    try {
      await expect(
        mirrorService.ensure(stub(false) as never, userId, false),
      ).rejects.toBeInstanceOf(ProblemException);
    } finally {
      search.mockRestore();
      warn.mockRestore();
    }
    expect(lines.join('\n')).toContain('STAFF_MIRROR_ORPHAN_NOT_FOUND');
    expect(lines.join('\n')).not.toContain(userId);
  });

  it('terminal hors mode TOPUP_DESK : refus, rien n’est compté', async () => {
    const { userId, code: c } = await issued();
    const ca = await FakeDeviceCa.fromFiles({
      certFile: api.tls.deviceCaCertFile,
      keyFile: api.tls.deviceCaFakeKeyFile,
    });
    const pos = await withOwner((db) =>
      new TestTerminal().enroll(db, {
        operatorId: w.ops.a,
        eventId: w.ids.eventA,
        posId: null,
        mode: 'KEYPAD_TPE',
        personalPhone: true,
        ca,
      }),
    );
    await pos.issueToken(api.app.get(DeviceTokenService, { strict: false }));
    const res = await activate(userId, { code: c, pin: PIN }, randomUUID(), pos);
    expect([403, 422]).toContain(res.status);
    expect((await code(userId)).attempts).toBe(0);
  });
});

describe('ADR-366 : seul IN_PERSON est servi', () => {
  it.each(['SMS', 'EMAIL'])(
    '%s : 409 CONFLICT_STATE avant toute émission, PIN intact',
    async (method) => {
      const w = await createMediaWorld();
      const identity = new FakeTerminalIdentity();
      const app = await createTestApp({
        identity: w.idp,
        overrides: [{ provide: TERMINAL_IDENTITY, useValue: identity }],
      });
      try {
        const p = await withOwner((db) =>
          w.idp.createPerson(db, {
            operatorId: w.ops.a,
            roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: w.ids.eventA }],
          }),
        );
        const call = () =>
          request(app.getHttpServer())
            .post(`/v1/operators/${w.ops.a}/users/${p.userId}/cashier-access`)
            .set({
              Authorization: `Bearer ${w.organizerAdminA.token}`,
              'Idempotency-Key': randomUUID(),
            });
        expect((await call()).status).toBe(201);
        const subject = (
          await ownerRows<{ kc_subject: string }>(
            'SELECT kc_subject FROM staff_mirror_account WHERE user_id = $1',
            [p.userId],
          )
        )[0]!.kc_subject;
        identity.accounts.get(subject)!.pin = '314159';
        await ownerRows(
          `INSERT INTO config_version
             (operator_id, scope_type, scope_id, version, valid_from, settings)
           VALUES ($1, 'EVENT', $2, 0, clock_timestamp(), $3::jsonb)`,
          [w.ops.a, w.ids.eventA, JSON.stringify({ cashier_access_method: method })],
        );
        const codes = () =>
          ownerRows('SELECT 1 FROM cashier_activation_code WHERE user_id = $1', [p.userId]);
        const before = (await codes()).length;
        const res = await call();
        expect(res.status).toBe(409);
        expect(res.body.code).toBe('CONFLICT_STATE');
        expect(res.body.code_value).toBeUndefined();
        expect((await codes()).length).toBe(before);
        expect(identity.accounts.get(subject)?.pin).toBe('314159');
      } finally {
        await app.close();
      }
    },
  );
});
