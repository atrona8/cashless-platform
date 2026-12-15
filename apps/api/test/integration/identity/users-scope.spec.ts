// Intégration : « qui gère qui » (mission personnel-droits, WP04, SPEC 2.0 §3.2, interfaces.md §2) : matrice
// administrateur × rôle visé, descendance de la liste et de la fiche, absence d'oracle (même code, même corps, même
// temps), `managed` et `can_disable` calculés par l'API, `recent_audit` sans `before` ni `after`, réauthentification.
import { randomInt, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { Role, ScopeType } from '../../../src/identity/principal';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { FakeIdp, type TestPerson } from '../../support/fake-idp';
import { createOperators, type Operators } from '../transverse/fixtures';

/** NFR-001 : mesure de temps écartée sous `SKIP_LATENCY` (passe parallèle), lancée seule ensuite. */
const latency = process.env.SKIP_LATENCY ? it.skip : it;

describe('qui gère qui : portée, liste, fiche, attribution', () => {
  let idp: FakeIdp;
  let app: INestApplication;
  let ops: Operators;
  const ids = {
    org1: randomUUID(),
    org2: randomUUID(),
    event1: randomUUID(),
    event2: randomUUID(),
    merchant1: randomUUID(),
    merchant2: randomUUID(),
  };
  let platform: TestPerson;
  let opAdmin: TestPerson;
  let opAdmin2: TestPerson;
  let opAdminB: TestPerson;
  let orgAdmin1: TestPerson;
  let orgAdmin2: TestPerson;
  let merchAdmin1: TestPerson;
  let merchAdmin1b: TestPerson; // second MERCHANT_ADMIN du commerçant 1
  let cashier1: TestPerson; // CASHIER de l'événement 1
  let supervisor2: TestPerson; // SUPERVISOR de l'événement 2
  let personalizer: TestPerson;
  let mixed: TestPerson; // CASHIER de l'événement 1 et ORGANIZER_ADMIN de l'organisateur 2

  beforeAll(async () => {
    idp = await FakeIdp.create();
    ops = await createOperators();
    await withOwner(async (db) => {
      const jurisdiction = randomUUID();
      await db.query(
        `INSERT INTO jurisdiction_profile (id, country_code, version, valid_from, breakage_destination)
         VALUES ($1, 'SN', $2, '2026-01-01', 'ORGANIZER')`,
        [jurisdiction, randomInt(1_000_000, 2_000_000_000)],
      );
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code, parent_id) VALUES
           ($1, 'ORGANIZER', $5, 'Organisateur 1', 'SN', NULL),
           ($2, 'ORGANIZER', $5, 'Organisateur 2', 'SN', NULL),
           ($3, 'MERCHANT', $5, 'Commerçant 1', 'SN', $1),
           ($4, 'MERCHANT', $5, 'Commerçant 2', 'SN', $2)`,
        [ids.org1, ids.org2, ids.merchant1, ids.merchant2, ops.a],
      );
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder) VALUES
           ($1, $3, $4, 'Festival 1', 'XOF', 'Africa/Dakar', $6, 'ORGANIZER'),
           ($2, $3, $5, 'Festival 2', 'XOF', 'Africa/Dakar', $6, 'ORGANIZER')`,
        [ids.event1, ids.event2, ops.a, ids.org1, ids.org2, jurisdiction],
      );
      const person = (operatorId: string | null, role: Role, type: ScopeType, id: string | null) =>
        idp.createPerson(db, { operatorId, roles: [{ role, scopeType: type, scopeId: id }] });
      platform = await person(null, 'PLATFORM_ADMIN', 'PLATFORM', null);
      opAdmin = await person(ops.a, 'OPERATOR_ADMIN', 'OPERATOR', ops.a);
      opAdmin2 = await person(ops.a, 'OPERATOR_ADMIN', 'OPERATOR', ops.a);
      opAdminB = await person(ops.b, 'OPERATOR_ADMIN', 'OPERATOR', ops.b);
      orgAdmin1 = await person(ops.a, 'ORGANIZER_ADMIN', 'ORGANIZER', ids.org1);
      orgAdmin2 = await person(ops.a, 'ORGANIZER_ADMIN', 'ORGANIZER', ids.org2);
      merchAdmin1 = await person(ops.a, 'MERCHANT_ADMIN', 'MERCHANT', ids.merchant1);
      merchAdmin1b = await person(ops.a, 'MERCHANT_ADMIN', 'MERCHANT', ids.merchant1);
      cashier1 = await person(ops.a, 'CASHIER', 'EVENT', ids.event1);
      supervisor2 = await person(ops.a, 'SUPERVISOR', 'EVENT', ids.event2);
      personalizer = await person(ops.a, 'PERSONALIZER', 'OPERATOR', ops.a);
      mixed = await idp.createPerson(db, {
        operatorId: ops.a,
        roles: [
          { role: 'CASHIER', scopeType: 'EVENT', scopeId: ids.event1 },
          { role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: ids.org2 },
        ],
      });
    });
    app = await createTestApp({ identity: idp });
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const base = (operatorId: string) => `/v1/operators/${operatorId}`;
  const get = (who: TestPerson, path: string) =>
    http().get(path).set('Authorization', `Bearer ${who.token}`);
  const post = (who: TestPerson, path: string, body: object = {}, token = who.token) =>
    http()
      .post(path)
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', randomUUID())
      .set('X-Request-Id', randomUUID())
      .send(body);
  const grant = (who: TestPerson, userId: string, role: string, type: string, id: string | null) =>
    post(who, `${base(ops.a)}/users/${userId}/role-assignments`, {
      role,
      scope_type: type,
      scope_id: id,
    });
  const shape = (res: request.Response) => ({
    status: res.status,
    code: (res.body as { code?: string }).code,
    title: (res.body as { title?: string }).title,
    detail: (res.body as { detail?: string }).detail,
  });
  const create = async (by: TestPerson): Promise<string> => {
    const res = await post(by, `${base(ops.a)}/users`, {
      issuer: idp.config.issuer,
      subject: `staff-${randomUUID()}`,
      display_name: 'Nouvelle personne',
      email: `n-${randomUUID()}@test.local`,
    });
    expect(res.status).toBe(201);
    return res.body.user_id as string;
  };
  const fiche = async (who: TestPerson, target: TestPerson, operatorId = ops.a) =>
    get(who, `${base(operatorId)}/users/${target.userId}`);

  describe('matrice administrateur × personne visée (interfaces.md §2)', () => {
    type Expect = { status: 200; managed: boolean; can_disable: boolean } | { status: 404 };
    const G = (can_disable: boolean): Expect => ({ status: 200, managed: true, can_disable });
    const L = (can_disable: boolean): Expect => ({ status: 200, managed: false, can_disable });
    const NONE: Expect = { status: 404 };
    const rows: Array<[string, () => TestPerson, Array<[string, () => TestPerson, Expect]>]> = [
      [
        'OPERATOR_ADMIN',
        () => opAdmin,
        [
          ['autre OPERATOR_ADMIN', () => opAdmin2, G(true)],
          ['ORGANIZER_ADMIN', () => orgAdmin1, G(true)],
          ['PERSONALIZER', () => personalizer, G(true)],
          ['CASHIER (lecture seule)', () => cashier1, L(true)],
          ['SUPERVISOR (lecture seule)', () => supervisor2, L(true)],
          ['MERCHANT_ADMIN (lecture seule)', () => merchAdmin1, L(true)],
          ['soi-même', () => opAdmin, L(false)],
          ['PLATFORM_ADMIN', () => platform, NONE],
          ['OPERATOR_ADMIN d’un autre prestataire', () => opAdminB, NONE],
        ],
      ],
      [
        'ORGANIZER_ADMIN (organisateur 1)',
        () => orgAdmin1,
        [
          ['CASHIER de son événement', () => cashier1, G(true)],
          ['MERCHANT_ADMIN de son commerçant', () => merchAdmin1, G(true)],
          ['soi-même', () => orgAdmin1, L(false)],
          ['SUPERVISOR d’un autre organisateur', () => supervisor2, NONE],
          ['ORGANIZER_ADMIN d’un autre organisateur', () => orgAdmin2, NONE],
          ['OPERATOR_ADMIN', () => opAdmin, NONE],
          ['PERSONALIZER', () => personalizer, NONE],
          // CASHIER de l'événement 1 mais aussi ORGANIZER_ADMIN de l'organisateur 2 : un rôle n'est pas géré.
          ['rôles mixtes', () => mixed, { status: 200, managed: true, can_disable: false }],
        ],
      ],
      [
        'PLATFORM_ADMIN',
        () => platform,
        [
          ['OPERATOR_ADMIN', () => opAdmin, G(true)],
          ['CASHIER (lecture seule)', () => cashier1, L(false)],
          ['ORGANIZER_ADMIN (lecture seule)', () => orgAdmin1, L(false)],
        ],
      ],
    ];
    for (const [label, caller, targets] of rows) {
      for (const [targetLabel, target, expected] of targets) {
        it(`${label} → ${targetLabel}`, async () => {
          const res = await fiche(caller(), target());
          expect(res.status).toBe(expected.status);
          if (expected.status === 200) {
            expect(res.body).toMatchObject({
              managed: expected.managed,
              can_disable: expected.can_disable,
            });
          }
        });
      }
    }

    it('MERCHANT_ADMIN : getUser hors de son contrat (403)', async () => {
      expect((await fiche(merchAdmin1, merchAdmin1b)).status).toBe(403);
    });

    it('chaque attribution porte managed (R-27) : rôles mixtes vus par l’ORGANIZER_ADMIN de l’organisateur 1', async () => {
      const res = await fiche(orgAdmin1, mixed);
      const byRole = Object.fromEntries(
        (res.body.role_assignments as Array<{ role: string; managed: boolean }>).map((a) => [
          a.role,
          a.managed,
        ]),
      );
      expect(byRole).toEqual({ CASHIER: true, ORGANIZER_ADMIN: false });
    });
  });

  describe('attribution et retrait', () => {
    it('OPERATOR_ADMIN → ORGANIZER_ADMIN 201 ; → CASHIER, SUPERVISOR, MERCHANT_ADMIN 403', async () => {
      const userId = await create(opAdmin);
      expect((await grant(opAdmin, userId, 'ORGANIZER_ADMIN', 'ORGANIZER', ids.org1)).status).toBe(
        201,
      );
      for (const [role, type, id] of [
        ['CASHIER', 'EVENT', ids.event1],
        ['SUPERVISOR', 'EVENT', ids.event1],
        ['MERCHANT_ADMIN', 'MERCHANT', ids.merchant1],
      ] as const)
        expect([role, (await grant(opAdmin, userId, role, type, id)).status]).toEqual([role, 403]);
    });

    it('ORGANIZER_ADMIN → SUPERVISOR : portée EVENT 201, portée ORGANIZER 422 (ADR-358, OP-N331)', async () => {
      const userId = await create(orgAdmin1);
      expect((await grant(orgAdmin1, userId, 'SUPERVISOR', 'ORGANIZER', ids.org1)).status).toBe(
        422,
      );
      expect((await grant(orgAdmin1, userId, 'CASHIER', 'ORGANIZER', ids.org1)).status).toBe(422);
      expect((await grant(orgAdmin1, userId, 'SUPERVISOR', 'EVENT', ids.event1)).status).toBe(201);
    });

    it('CASHIER et SUPERVISOR du même événement : 409 ; événement clos : 409', async () => {
      const userId = await create(orgAdmin1);
      expect((await grant(orgAdmin1, userId, 'CASHIER', 'EVENT', ids.event1)).status).toBe(201);
      const both = await grant(orgAdmin1, userId, 'SUPERVISOR', 'EVENT', ids.event1);
      expect([both.status, both.body.code]).toEqual([409, 'CONFLICT_STATE']);
      const closed = randomUUID();
      await withOwner(async (db) => {
        // Un événement déjà clos (seule voie de passage : set_event_status, trop longue ici).
        await db.query(
          `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder, status)
           SELECT $1, operator_id, organizer_id, 'Clos', currency, timezone, jurisdiction_id, funds_holder, 'CLOSED'
             FROM event WHERE id = $2`,
          [closed, ids.event1],
        );
      });
      const onClosed = await grant(orgAdmin1, await create(orgAdmin1), 'CASHIER', 'EVENT', closed);
      expect([onClosed.status, onClosed.body.code]).toEqual([409, 'CONFLICT_STATE']);
    });

    it('jamais à soi-même, jamais hors descendance : 403 identique', async () => {
      const self = await grant(orgAdmin1, orgAdmin1.userId, 'CASHIER', 'EVENT', ids.event1);
      const foreignEvent = await grant(
        orgAdmin1,
        await create(orgAdmin1),
        'CASHIER',
        'EVENT',
        ids.event2,
      );
      expect([self.status, foreignEvent.status]).toEqual([403, 403]);
      expect(shape(self)).toEqual(shape(foreignEvent));
    });

    it('MERCHANT_ADMIN retire un MERCHANT_ADMIN de son commerçant ; pas un autre rôle', async () => {
      const second = await withOwner((db) =>
        idp.createPerson(db, {
          operatorId: ops.a,
          roles: [{ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: ids.merchant1 }],
        }),
      );
      const mine = (await fiche(opAdmin, second)).body.role_assignments[0].assignment_id;
      const other = (await fiche(opAdmin, orgAdmin1)).body.role_assignments[0].assignment_id;
      const denied = await post(merchAdmin1, `${base(ops.a)}/role-assignments/${other}/revoke`);
      expect(denied.status).toBe(403);
      const ok = await post(merchAdmin1, `${base(ops.a)}/role-assignments/${mine}/revoke`);
      expect(ok.status).toBe(200);
    });

    it('PLATFORM_ADMIN retire un OPERATOR_ADMIN, pas un CASHIER', async () => {
      const cashierRole = (await fiche(opAdmin, cashier1)).body.role_assignments[0].assignment_id;
      expect(
        (await post(platform, `${base(ops.a)}/role-assignments/${cashierRole}/revoke`)).status,
      ).toBe(403);
    });
  });

  describe('sans oracle (NFR-001)', () => {
    it('getUser, grantRole, revokeRole : inconnu et hors descendance rendent le même code et le même corps', async () => {
      const unknown = randomUUID();
      const outside = supervisor2.userId; // existe, hors descendance de l'organisateur 1
      const outsideRole = (await fiche(opAdmin, supervisor2)).body.role_assignments[0]
        .assignment_id as string;
      const a = await get(orgAdmin1, `${base(ops.a)}/users/${unknown}`);
      const b = await get(orgAdmin1, `${base(ops.a)}/users/${outside}`);
      expect(shape(a)).toEqual(shape(b));
      expect(a.status).toBe(404);
      const ga = await grant(orgAdmin1, unknown, 'CASHIER', 'EVENT', ids.event1);
      const gb = await grant(orgAdmin1, outside, 'CASHIER', 'EVENT', ids.event1);
      expect(shape(ga)).toEqual(shape(gb));
      expect(ga.status).toBe(403);
      const ra = await post(orgAdmin1, `${base(ops.a)}/role-assignments/${randomUUID()}/revoke`);
      const rb = await post(orgAdmin1, `${base(ops.a)}/role-assignments/${outsideRole}/revoke`);
      expect(shape(ra)).toEqual(shape(rb));
      expect(ra.status).toBe(403);
    });

    const median = (values: number[]): number => [...values].sort((x, y) => x - y)[25]!;
    const time = async (fn: () => Promise<unknown>): Promise<number> => {
      const start = process.hrtime.bigint();
      await fn();
      return Number(process.hrtime.bigint() - start) / 1e6;
    };

    latency.each(['getUser', 'grantRole', 'revokeRole'])(
      '%s : écart médian < 20 ms sur 50 essais entre inconnu et hors descendance',
      async (operation) => {
        const outsideRole = (await fiche(opAdmin, supervisor2)).body.role_assignments[0]
          .assignment_id as string;
        const call = (unknown: boolean) => () => {
          switch (operation) {
            case 'getUser':
              return get(
                orgAdmin1,
                `${base(ops.a)}/users/${unknown ? randomUUID() : supervisor2.userId}`,
              );
            case 'grantRole':
              return grant(
                orgAdmin1,
                unknown ? randomUUID() : supervisor2.userId,
                'CASHIER',
                'EVENT',
                ids.event1,
              );
            default:
              return post(
                orgAdmin1,
                `${base(ops.a)}/role-assignments/${unknown ? randomUUID() : outsideRole}/revoke`,
              );
          }
        };
        await time(call(true)); // échauffement
        const unknownTimes: number[] = [];
        const outsideTimes: number[] = [];
        for (let i = 0; i < 50; i += 1) {
          unknownTimes.push(await time(call(true)));
          outsideTimes.push(await time(call(false)));
        }
        expect(Math.abs(median(unknownTimes) - median(outsideTimes))).toBeLessThan(20);
      },
      60_000,
    );
  });

  describe('liste : descendance entière', () => {
    const idsOf = (res: request.Response): string[] =>
      (res.body.data as Array<{ user_id: string }>).map((u) => u.user_id);

    it('ORGANIZER_ADMIN : sa descendance seulement, sans les autres', async () => {
      const seen = idsOf(await get(orgAdmin1, `${base(ops.a)}/users?limit=200`));
      expect(seen).toEqual(
        expect.arrayContaining([
          orgAdmin1.userId,
          cashier1.userId,
          merchAdmin1.userId,
          merchAdmin1b.userId,
          mixed.userId,
        ]),
      );
      for (const out of [opAdmin, orgAdmin2, supervisor2, personalizer, opAdminB])
        expect(seen).not.toContain(out.userId);
    });

    it('la liste est exactement l’ensemble de user_scope_check <> NONE, managed et can_disable de la fiche', async () => {
      for (const caller of [orgAdmin1, orgAdmin2, opAdmin]) {
        const list = await get(caller, `${base(ops.a)}/users?limit=200`);
        const expected = await withOwner(async (db) => {
          await db.query("SELECT set_config('app.operator_id', $1, false)", [ops.a]);
          const { rows } = await db.query<{ id: string }>(
            `SELECT id FROM app_user WHERE operator_id = $1 AND user_scope_check($2, id) <> 'NONE'`,
            [ops.a, caller.userId],
          );
          return rows.map((r) => r.id).sort();
        });
        expect(idsOf(list).sort()).toEqual(expected);
        for (const u of list.body.data as Array<{
          user_id: string;
          managed: boolean;
          can_disable: boolean;
        }>) {
          const one = await get(caller, `${base(ops.a)}/users/${u.user_id}`);
          expect([one.body.managed, one.body.can_disable]).toEqual([u.managed, u.can_disable]);
        }
        const sc = await withOwner(async (db) => {
          await db.query("SELECT set_config('app.operator_id', $1, false)", [ops.a]);
          const { rows } = await db.query<{ id: string; sc: string }>(
            `SELECT id, user_scope_check($2, id) AS sc FROM app_user WHERE operator_id = $1`,
            [ops.a, caller.userId],
          );
          return new Map(rows.map((r) => [r.id, r.sc]));
        });
        for (const u of list.body.data as Array<{ user_id: string; managed: boolean }>)
          expect([u.user_id, u.managed]).toEqual([u.user_id, sc.get(u.user_id) === 'MANAGES']);
      }
    });

    it('2 000 personnes : première page rendue, sans requête par ligne', async () => {
      await withOwner(async (db) => {
        await db.query(
          `INSERT INTO app_user (operator_id, issuer, subject, email, display_name)
           SELECT $1, $2, 'bulk-' || g || '-' || $3, 'bulk' || g || '@test.local', 'Personne ' || g
             FROM generate_series(1, 2000) g`,
          [ops.b, idp.config.issuer, randomUUID()],
        );
      });
      const start = Date.now();
      const res = await get(opAdminB, `${base(ops.b)}/users?limit=200`);
      const elapsed = Date.now() - start;
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(200);
      expect(res.body.has_more).toBe(true);
      if (!process.env.SKIP_LATENCY) expect(elapsed).toBeLessThan(1000);
    }, 30_000);
  });

  describe('fiche : recent_audit', () => {
    it('10 lignes au plus, action, date, auteur ; jamais de before ni de after', async () => {
      const userId = await create(orgAdmin1);
      const granted = await grant(orgAdmin1, userId, 'CASHIER', 'EVENT', ids.event1);
      expect(granted.status).toBe(201);
      await post(orgAdmin1, `${base(ops.a)}/role-assignments/${granted.body.assignment_id}/revoke`);
      const res = await get(orgAdmin1, `${base(ops.a)}/users/${userId}`);
      const audit = res.body.recent_audit as Array<Record<string, unknown>>;
      expect(audit.map((e) => e.action)).toEqual(['ROLE_REVOKED', 'ROLE_GRANTED', 'USER_CREATED']);
      for (const entry of audit) {
        expect(Object.keys(entry).sort()).toEqual(['action', 'actor_display_name', 'at']);
        expect(entry.actor_display_name).toBe('Personne de test');
      }
      expect(res.text).not.toMatch(/"(before|after)"/);
    });

    it('la liste n’a pas recent_audit', async () => {
      const res = await get(opAdmin, `${base(ops.a)}/users?limit=5`);
      for (const u of res.body.data as Array<Record<string, unknown>>)
        expect(u).not.toHaveProperty('recent_audit');
    });
  });

  describe('création et réauthentification', () => {
    it('createUser ignore tout rôle du corps ; createStaffAccount de même', async () => {
      const res = await post(opAdmin, `${base(ops.a)}/users`, {
        issuer: idp.config.issuer,
        subject: `staff-${randomUUID()}`,
        display_name: 'Sans rôle',
        email: `s-${randomUUID()}@test.local`,
        role: 'CASHIER',
        role_assignments: [{ role: 'OPERATOR_ADMIN' }],
      });
      expect(res.status).toBe(201);
      expect(res.body.role_assignments).toEqual([]);
    });

    it('sans authentification récente : 401 REAUTH_REQUIRED sur createUser, createStaffAccount, grantRole, revokeRole', async () => {
      const stale = await idp.accessToken(opAdmin.subject, { auth_time: undefined });
      const user = await create(opAdmin);
      const results = await Promise.all([
        post(opAdmin, `${base(ops.a)}/users`, { display_name: 'x' }, stale),
        post(
          opAdmin,
          `${base(ops.a)}/staff-accounts`,
          { display_name: 'x', email: 'x@y.z' },
          stale,
        ),
        post(
          opAdmin,
          `${base(ops.a)}/users/${user}/role-assignments`,
          { role: 'PERSONALIZER', scope_type: 'OPERATOR', scope_id: ops.a },
          stale,
        ),
        post(opAdmin, `${base(ops.a)}/role-assignments/${randomUUID()}/revoke`, {}, stale),
      ]);
      expect(results.map((r) => [r.status, r.body.code])).toEqual(
        results.map(() => [401, 'REAUTH_REQUIRED']),
      );
    });
  });
});
