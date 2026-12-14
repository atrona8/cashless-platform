// Intégration : `createStaffSession` et la liaison de la session au terminal (mission E, WP08 ; interfaces.md §1.1 ;
// ADR-360, ADR-361, OP-N333, OP-N334 ; FR-013, FR-014, NFR-001 à NFR-003, SC-003 hors back-office). Le PIN est vérifié
// par le faux royaume des terminaux (vrai jeton signé) ; l'essai est compté en base AVANT l'appel.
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
const WRONG = '915284';

describe('createStaffSession', () => {
  let idp: FakeIdp;
  let identity: SigningTerminalIdentity;
  let app: INestApplication;
  let operatorId: string;
  let organizer: string;
  let eventId: string;
  let desk: TestDevice;
  let otherDesk: TestDevice;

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
      desk = await createTestDevice(db, { operatorId, eventId, kind: 'TOPUP' });
      otherDesk = await createTestDevice(db, { operatorId, eventId, kind: 'TOPUP' });
    });
    app = await createTestApp({
      identity: idp,
      overrides: [{ provide: TERMINAL_IDENTITY, useValue: identity }],
    });
  });
  afterAll(async () => {
    await app.close();
  });

  /** Caissier avec compte miroir et PIN ; `role` : le rôle de l'événement (défaut `CASHIER`). */
  const staff = async (
    options: { role?: 'CASHIER' | 'SUPERVISOR'; pin?: string | null; status?: 'DISABLED' } = {},
  ): Promise<TestPerson> => {
    const person = await withOwner((db) =>
      idp.createPerson(db, {
        operatorId,
        status: options.status,
        roles: [{ role: options.role ?? 'CASHIER', scopeType: 'EVENT', scopeId: eventId }],
      }),
    );
    const { subject } = await identity.createMirror(person.userId);
    if (options.pin !== null) await identity.setPin(subject, options.pin ?? PIN);
    await withOwner((db) =>
      idp.terminal.mirror(db, { userId: person.userId, subject }, operatorId),
    );
    return { ...person, subject };
  };

  const open = (
    cashierId: string,
    pin: string,
    options: { device?: TestDevice; key?: string } = {},
  ) =>
    request(app.getHttpServer())
      .post('/v1/staff-sessions')
      .set((options.device ?? desk).headers)
      .set('Idempotency-Key', options.key ?? randomUUID())
      .send({ cashier_id: cashierId, pin });

  const lock = (userId: string) =>
    withOwner(async (db) => {
      const { rows } = await db.query<{
        failed_attempts: number;
        locked_until: Date | null;
        gap_ms: number | null;
      }>(
        `SELECT failed_attempts, locked_until,
                extract(epoch FROM (locked_until - last_attempt_at)) * 1000 AS gap_ms
           FROM staff_pin_lock WHERE user_id = $1`,
        [userId],
      );
      return rows[0] ?? { failed_attempts: 0, locked_until: null, gap_ms: null };
    });

  /** Route de guichet (`CounterAuth`) : corps vide, l'authentification est jugée avant le corps (422 si admise). */
  const counter = (token: string, device: TestDevice) =>
    request(app.getHttpServer())
      .post('/v1/media/activations')
      .set(device.headers)
      .set('Idempotency-Key', randomUUID())
      .set('X-Staff-Authorization', `Bearer ${token}`)
      .send({});

  it('PIN juste : 201, jeton du royaume des terminaux, session liée au terminal, audit sans secret', async () => {
    const cashier = await staff();
    const res = await open(cashier.userId, PIN);
    expect(res.status).toBe(201);
    expect(res.body.token_type).toBe('Bearer');
    const verified = await idp.verifier().verifyStaffSession(res.body.access_token as string);
    expect(verified.subject).toBe(cashier.subject);
    const expires = new Date(res.body.expires_at as string).getTime();
    expect(expires).toBeLessThanOrEqual(Date.now() + 12 * 3600 * 1000);
    expect(expires).toBeGreaterThan(Date.now());

    const bound = await withOwner(
      async (db) =>
        (
          await db.query(
            'SELECT user_id, device_id, revoked_at FROM staff_session WHERE jti = $1',
            [verified.tokenId],
          )
        ).rows,
    );
    expect(bound).toEqual([
      { user_id: cashier.userId, device_id: desk.deviceId, revoked_at: null },
    ]);
    expect(await lock(cashier.userId)).toMatchObject({ failed_attempts: 0, locked_until: null });

    const audit = await withOwner(
      async (db) =>
        (
          await db.query(
            `SELECT action, actor_id, after::text AS after FROM audit_log
              WHERE object_id = $1 AND action = 'STAFF_SESSION_OPENED'`,
            [cashier.userId],
          )
        ).rows,
    );
    expect(audit).toHaveLength(1);
    expect(audit[0]!.actor_id).toBe(cashier.userId);
    const everything = await withOwner(async (db) => {
      const { rows } = await db.query<{ t: string }>(
        `SELECT coalesce(string_agg(a::text, ' '), '') AS t FROM audit_log a WHERE a.object_id = $1`,
        [cashier.userId],
      );
      const idem = await db.query<{ t: string }>(
        `SELECT coalesce(string_agg(i::text, ' '), '') AS t FROM api_idempotency i`,
      );
      return rows[0]!.t + idem.rows[0]!.t;
    });
    expect(everything).not.toContain(res.body.access_token);
    expect(everything).not.toContain(PIN);
  });

  it('refus uniques : PIN faux, inconnu, sans PIN posé, désactivé, SUPERVISOR : même 401, même corps', async () => {
    const wrong = await open((await staff()).userId, WRONG);
    const unknown = await open(randomUUID(), PIN);
    const toActivate = await open((await staff({ pin: null })).userId, PIN);
    const disabled = await open((await staff({ status: 'DISABLED' })).userId, PIN);
    const supervisor = await open((await staff({ role: 'SUPERVISOR' })).userId, PIN);
    for (const res of [wrong, unknown, toActivate, disabled, supervisor]) {
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('STAFF_PIN_INVALID');
      expect({ ...res.body, instance: undefined, request_id: undefined }).toEqual({
        ...wrong.body,
        instance: undefined,
        request_id: undefined,
      });
    }
  });

  it('l essai est compté en base AVANT l appel au royaume : royaume indisponible, essai compté', async () => {
    const cashier = await staff();
    identity.behavior = 'UNAVAILABLE';
    try {
      const res = await open(cashier.userId, PIN);
      expect(res.status).toBe(503);
    } finally {
      identity.behavior = 'OK';
    }
    expect((await lock(cashier.userId)).failed_attempts).toBe(1);
  });

  it('5 PIN faux : blocage de 15 min exactement, même avec le bon PIN, audit STAFF_LOCKED', async () => {
    const cashier = await staff();
    for (let i = 0; i < 5; i += 1) expect((await open(cashier.userId, WRONG)).status).toBe(401);
    const state = await lock(cashier.userId);
    expect(state.failed_attempts).toBe(5);
    // 15 min ni plus ni moins (deux lectures d'horloge de la même instruction : quelques microsecondes d'écart).
    expect(Math.abs(Number(state.gap_ms) - 15 * 60 * 1000)).toBeLessThan(1000);
    const locked = await withOwner(
      async (db) =>
        (
          await db.query(
            `SELECT count(*)::int AS n FROM audit_log WHERE object_id = $1 AND action = 'STAFF_LOCKED'`,
            [cashier.userId],
          )
        ).rows[0]!.n,
    );
    expect(locked).toBe(1);
    expect((await open(cashier.userId, PIN)).status).toBe(401);
    // Terminal différent : le blocage vaut pour tous les terminaux.
    expect((await open(cashier.userId, PIN, { device: otherDesk })).status).toBe(401);
    // Échéance non atteinte (14 min 59 s restantes) : toujours bloqué ; échue : un essai repart de zéro.
    await withOwner((db) =>
      db.query(
        `UPDATE staff_pin_lock SET locked_until = clock_timestamp() + interval '14 minutes 59 seconds'
          WHERE user_id = $1`,
        [cashier.userId],
      ),
    );
    expect((await open(cashier.userId, PIN)).status).toBe(401);
    await withOwner((db) =>
      db.query(
        `UPDATE staff_pin_lock SET locked_until = clock_timestamp() - interval '1 second' WHERE user_id = $1`,
        [cashier.userId],
      ),
    );
    // Le royaume (faux) a compté 5 faux (seuil 10 : seconde couche) ; le bon PIN passe.
    expect((await open(cashier.userId, PIN)).status).toBe(201);
    expect(await lock(cashier.userId)).toMatchObject({ failed_attempts: 0, locked_until: null });
  });

  it('20 essais parallèles de terminaux différents : jamais plus de 5 PIN faux transmis au royaume', async () => {
    const cashier = await staff();
    const desks = await withOwner((db) =>
      Promise.all(
        Array.from({ length: 20 }, () =>
          createTestDevice(db, { operatorId, eventId, kind: 'TOPUP' }),
        ),
      ),
    );
    const results = await Promise.all(desks.map((d) => open(cashier.userId, WRONG, { device: d })));
    expect(results.every((r) => r.status === 401)).toBe(true);
    const account = identity.accounts.get(cashier.subject)!;
    expect(account.failures).toBe(5);
    expect((await lock(cashier.userId)).failed_attempts).toBe(5);
  });

  it('un second essai simultané du même terminal : 429 RATE_LIMITED', async () => {
    const cashier = await staff();
    const results = await Promise.all(Array.from({ length: 8 }, () => open(cashier.userId, WRONG)));
    const statuses = results.map((r) => r.status);
    expect(statuses.every((s) => s === 401 || s === 429)).toBe(true);
    // Un seul essai à la fois par terminal : les autres reçoivent 429 (verrou en base).
    expect(statuses).toContain(429);
    expect(account(cashier.subject)).toBeLessThanOrEqual(5);
  });
  const account = (subject: string) => identity.accounts.get(subject)!.failures;

  it('jeton de session présenté par un autre terminal : 401 ; par le terminal de la session : admis', async () => {
    const cashier = await staff();
    const res = await open(cashier.userId, PIN);
    const token = res.body.access_token as string;
    const own = await counter(token, desk);
    expect(own.status).not.toBe(401);
    const other = await counter(token, otherDesk);
    expect(other.status).toBe(401);
  });

  it('borne entre royaumes : jeton du royaume cashless (même audience) refusé dans X-Staff-Authorization', async () => {
    const cashier = await staff();
    const cashless = await idp.accessToken(cashier.subject);
    expect((await counter(cashless, desk)).status).toBe(401);
    // Et dans l'autre sens : jeton de session du royaume des terminaux refusé comme jeton de personne.
    const session = (await open(cashier.userId, PIN)).body.access_token as string;
    const res = await request(app.getHttpServer())
      .get(`/v1/operators/${operatorId}/users`)
      .set('Authorization', `Bearer ${session}`);
    expect(res.status).toBe(401);
    // Jeton signé par une autre clé que celle du royaume, même émetteur : refusé.
    const forged = await idp.terminal.sessionToken({ subject: cashier.subject, otherKey: true });
    expect((await counter(forged, desk)).status).toBe(401);
    // Jeton du royaume des terminaux mais d'une session inconnue de la base : refusé.
    const unknown = await idp.terminal.sessionToken({ subject: cashier.subject });
    expect((await counter(unknown, desk)).status).toBe(401);
  });

  it('retrait du rôle, désactivation : 401 à la requête suivante (NFR-003)', async () => {
    const byRole = await staff();
    const tokenA = (await open(byRole.userId, PIN)).body.access_token as string;
    expect((await counter(tokenA, desk)).status).not.toBe(401);
    await withOwner((db) =>
      db.query(
        `UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = user_id
          WHERE user_id = $1 AND role = 'CASHIER'`,
        [byRole.userId],
      ),
    );
    expect((await counter(tokenA, desk)).status).toBe(401);

    const byDisable = await staff();
    const tokenB = (await open(byDisable.userId, PIN)).body.access_token as string;
    expect((await counter(tokenB, desk)).status).not.toBe(401);
    await withOwner((db) =>
      db.query(
        `UPDATE app_user SET status = 'DISABLED', disabled_at = clock_timestamp() WHERE id = $1`,
        [byDisable.userId],
      ),
    );
    expect((await counter(tokenB, desk)).status).toBe(401);

    const byResend = await staff();
    const tokenC = (await open(byResend.userId, PIN)).body.access_token as string;
    await withOwner(async (db) => {
      await db.query("SELECT set_config('app.operator_id', $1, false)", [operatorId]);
      await db.query(`SELECT staff_session_revoke_user($1, 'ACCESS_RESENT')`, [byResend.userId]);
    });
    expect((await counter(tokenC, desk)).status).toBe(401);
  });

  it('un renvoi de la même clé : 409, jamais rejoué ; le PIN mal formé : 422 sans écho', async () => {
    const cashier = await staff();
    const key = randomUUID();
    expect((await open(cashier.userId, PIN, { key })).status).toBe(201);
    const replay = await open(cashier.userId, PIN, { key });
    expect(replay.status).toBe(409);
    expect(JSON.stringify(replay.body)).not.toContain('eyJ');
    const bad = await open(cashier.userId, '12ab');
    expect(bad.status).toBe(422);
    expect(JSON.stringify(bad.body)).not.toContain('12ab');
  });

  const latency = process.env.SKIP_LATENCY ? it.skip : it;
  latency(
    'même durée (écart médian < 20 ms) pour un PIN faux et pour un caissier inconnu',
    async () => {
      const timed = async (cashierId: string): Promise<number> => {
        const started = process.hrtime.bigint();
        await open(cashierId, WRONG);
        return Number(process.hrtime.bigint() - started) / 1e6;
      };
      const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1]!;
      const known: number[] = [];
      const unknown: number[] = [];
      for (let i = 0; i < 50; i += 1) {
        // Un caissier neuf à chaque essai : le blocage ne change pas le chemin mesuré.
        known.push(await timed((await staff()).userId));
        unknown.push(await timed(randomUUID()));
      }
      expect(Math.abs(median(known) - median(unknown))).toBeLessThan(20);
    },
    120_000,
  );
});
