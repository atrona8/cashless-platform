// Intégration : administrateurs du commerçant par le MERCHANT_ADMIN (MCH-08, mission AU, WP16, ADR-380, OP-N351).
// `listMerchantAdmins` enrichie, `inviteMerchantAdmin`, `resendMerchantAdminInvitation`, `removeMerchantAdmin` :
// portée (404 identique), réauth récente avant tout effet, idempotence, audit, liste blanche des champs, lien envoyé
// en dernier, compensation du compte créé. La concurrence est dans `merchant-admins-race.spec.ts`.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ProblemException } from '../../../src/errors/problem';
import {
  FakeIdentityAccounts,
  IDENTITY_ACCOUNTS,
} from '../../../src/identity/staff-accounts/identity-accounts';
import { UsersService } from '../../../src/identity/users/users.service';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, type MediaWorld } from '../../support/media-fixtures';

interface Admin {
  person: TestPerson;
  assignmentId: string;
}

describe('administrateurs du commerçant : inviter, relancer, retirer (MCH-08)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  const accounts = new FakeIdentityAccounts();
  let m1: string;
  let m2: string;
  let mB: string;
  let boss: Admin; // MERCHANT_ADMIN de m1, appelant habituel
  let second: Admin; // second administrateur de m1
  let other: Admin; // administrateur de m2 (même prestataire)
  let foreign: Admin; // administrateur de mB (autre prestataire)
  let stale: string;

  const makeAdmin = (
    operatorId: string,
    merchantId: string,
    name: string,
    extra: { email?: string | null; extraRole?: boolean } = {},
  ): Promise<Admin> =>
    withOwner(async (db) => {
      const person = await w.idp.createPerson(db, {
        operatorId,
        roles: [{ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: merchantId }],
      });
      await db.query(`UPDATE app_user SET display_name = $2 WHERE id = $1`, [person.userId, name]);
      if (extra.email === null)
        await db.query(`UPDATE app_user SET email = NULL, phone = $2 WHERE id = $1`, [
          person.userId,
          `+22177${String(Math.floor(Math.random() * 9000000) + 1000000)}`,
        ]);
      if (extra.extraRole)
        await db.query(
          `INSERT INTO role_assignment (user_id, role, scope_type, scope_id)
           VALUES ($1, 'ORGANIZER_ADMIN', 'ORGANIZER', $2)`,
          [person.userId, w.ids.organizerA],
        );
      const { rows } = await db.query<{ id: string }>(
        `SELECT id FROM role_assignment WHERE user_id = $1 AND role = 'MERCHANT_ADMIN'`,
        [person.userId],
      );
      return { person, assignmentId: rows[0]!.id };
    });

  beforeAll(async () => {
    w = await createMediaWorld();
    [m1, m2, mB] = [randomUUID(), randomUUID(), randomUUID()];
    await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, parent_id) VALUES
           ($1, 'MERCHANT', $4, 'Commerçant 1', $6), ($2, 'MERCHANT', $4, 'Commerçant 2', $6),
           ($3, 'MERCHANT', $5, 'Commerçant B', $7)`,
        [m1, m2, mB, w.ops.a, w.ops.b, w.ids.organizerA, w.ids.organizerB],
      );
    });
    boss = await makeAdmin(w.ops.a, m1, 'Awa Premier');
    second = await makeAdmin(w.ops.a, m1, 'Binta Second');
    other = await makeAdmin(w.ops.a, m2, 'Cheikh Autre');
    foreign = await makeAdmin(w.ops.b, mB, 'Dame Étranger');
    stale = await w.idp.accessToken(boss.person.subject, { auth_time: undefined });
    app = await createTestApp({
      identity: w.idp,
      overrides: [{ provide: IDENTITY_ACCOUNTS, useValue: accounts }],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    accounts.behavior = 'OK';
  });

  const send = (
    method: 'get' | 'post',
    token: string,
    path: string,
    body?: object,
    key: string | null = randomUUID(),
    requestId: string = randomUUID(),
  ) => {
    const req = request(app.getHttpServer())
      [method](`/v1${path}`)
      .set('Authorization', `Bearer ${token}`);
    if (method === 'post') {
      if (key !== null) req.set('Idempotency-Key', key);
      req.set('X-Request-Id', requestId);
      return body === undefined ? req : req.send(body);
    }
    return req;
  };
  const invite = (
    who: TestPerson,
    merchant: string,
    body: object,
    key?: string | null,
    rid?: string,
  ) => send('post', who.token, `/merchants/${merchant}/admins`, body, key, rid);
  const resend = (who: TestPerson, merchant: string, assignment: string, key?: string | null) =>
    send(
      'post',
      who.token,
      `/merchants/${merchant}/admins/${assignment}/invitation`,
      undefined,
      key,
    );
  const remove = (who: TestPerson, merchant: string, assignment: string, key?: string | null) =>
    send('post', who.token, `/merchants/${merchant}/admins/${assignment}/remove`, undefined, key);
  const list = (who: TestPerson, merchant: string) =>
    send('get', who.token, `/merchants/${merchant}/admins`);
  const fresh = () => `awa-${randomUUID()}@festival.test`;
  const same = (body: Record<string, unknown>) => ({ ...body, instance: undefined });
  // Comptages limités aux deux prestataires du test (A, et B pour les refus hors périmètre) : d'autres suites, lancées
  // en parallèle par la CI, écrivent ailleurs dans la même base (234 contre 235 sur un comptage global).
  const counts = () =>
    withOwner(async (db) => {
      const count = async (table: string) =>
        Number(
          (
            await db.query(`SELECT count(*) FROM ${table} WHERE operator_id = ANY($1::uuid[])`, [
              [w.ops.a, w.ops.b],
            ])
          ).rows[0]!.count,
        );
      return {
        users: await count('app_user'),
        roles: await count('role_assignment'),
        audit: await count('audit_log'),
        replays: await count('api_idempotency'),
      };
    });

  it('1. invitation : 201, personne, attribution du chemin, un lien, trois lignes d’audit, rien de secret', async () => {
    const email = fresh();
    const requestId = randomUUID();
    const links = accounts.invitations.length;
    const res = await invite(
      boss.person,
      m1,
      { display_name: 'Nouvelle Admin', email },
      undefined,
      requestId,
    );
    expect(res.status).toBe(201);
    expect(contractViolations('MerchantAdmin', res.body)).toEqual([]);
    expect(res.headers.location).toBe(`/v1/merchants/${m1}/admins`);
    expect(res.body).toMatchObject({
      display_name: 'Nouvelle Admin',
      is_self: false,
      can_remove: true,
      can_resend_invitation: true,
    });
    expect(accounts.invitations).toHaveLength(links + 1);
    const created = accounts.accounts.get(email)!;
    const stored = await withOwner(async (db) => {
      const user = await db.query(`SELECT id, created_by, subject FROM app_user WHERE email = $1`, [
        email,
      ]);
      const roles = await db.query(
        `SELECT role, scope_type, scope_id, granted_by FROM role_assignment WHERE user_id = $1`,
        [user.rows[0]!.id],
      );
      const audit = await db.query(
        `SELECT action, actor_role FROM audit_log WHERE request_id = $1 ORDER BY id`,
        [requestId],
      );
      return { user: user.rows[0]!, roles: roles.rows, audit: audit.rows };
    });
    expect(stored.user.created_by).toBe(boss.person.userId);
    expect(stored.user.subject).toBe(created.subject);
    expect(stored.roles).toEqual([
      {
        role: 'MERCHANT_ADMIN',
        scope_type: 'MERCHANT',
        scope_id: m1,
        granted_by: boss.person.userId,
      },
    ]);
    expect(stored.audit.map((a: { action: string }) => a.action).sort()).toEqual([
      'ROLE_GRANTED',
      'USER_CREATED',
      'USER_INVITATION_SENT',
    ]);
    for (const line of stored.audit) expect(line.actor_role).toBe('MERCHANT_ADMIN');
    const text = JSON.stringify(res.body);
    for (const secret of [email, created.subject, stored.user.id, 'login', 'password'])
      expect(text).not.toContain(secret);
    expect(Object.keys(res.body).sort()).toEqual([
      'assignment_id',
      'can_remove',
      'can_resend_invitation',
      'display_name',
      'granted_at',
      'is_self',
    ]);
  });

  it('2. rôle, portée et téléphone du corps sont ignorés : seule l’attribution du chemin existe', async () => {
    const email = fresh();
    const res = await invite(boss.person, m1, {
      display_name: 'Intruse',
      email,
      phone: '+221770000001',
      role: 'OPERATOR_ADMIN',
      scope_type: 'OPERATOR',
      scope_id: m2,
    });
    expect(res.status).toBe(201);
    const stored = await withOwner(async (db) => {
      const user = await db.query(`SELECT id, phone FROM app_user WHERE email = $1`, [email]);
      const roles = await db.query(
        `SELECT role, scope_type, scope_id FROM role_assignment WHERE user_id = $1`,
        [user.rows[0]!.id],
      );
      return { phone: user.rows[0]!.phone, roles: roles.rows };
    });
    expect(stored.phone).toBeNull();
    expect(stored.roles).toEqual([
      { role: 'MERCHANT_ADMIN', scope_type: 'MERCHANT', scope_id: m1 },
    ]);
  });

  it('3. sans e-mail (téléphone seul) : 422 et rien n’est créé', async () => {
    const before = await counts();
    const accountsBefore = accounts.accounts.size;
    for (const body of [
      { display_name: 'Sans mail', phone: '+221770000002' },
      { display_name: 'Rien' },
    ]) {
      const res = await invite(boss.person, m1, body);
      expect(res.status).toBe(422);
    }
    const after = await counts();
    expect([after.users, after.roles]).toEqual([before.users, before.roles]);
    expect(accounts.accounts.size).toBe(accountsBefore);
  });

  it('4. envoi du lien impossible : 503, rien ne reste, compte supprimé ; refus du grant : aucun lien', async () => {
    const before = await counts();
    const links = accounts.invitations.length;
    const removed = accounts.removed.length;
    accounts.behavior = 'MAIL_DOWN';
    const down = await invite(boss.person, m1, { display_name: 'Panne', email: fresh() });
    expect(down.status).toBe(503);
    accounts.behavior = 'OK';
    expect(accounts.invitations).toHaveLength(links);
    expect(accounts.removed).toHaveLength(removed + 1);
    const mid = await counts();
    expect([mid.users, mid.roles]).toEqual([before.users, before.roles]);

    // Refus forcé du grant : tout est annulé et le lien n'est jamais parti (il est envoyé en dernier).
    const users = app.get(UsersService, { strict: false });
    const spy = jest.spyOn(users, 'grant').mockRejectedValueOnce(new ProblemException('FORBIDDEN'));
    const refused = await invite(boss.person, m1, { display_name: 'Refusée', email: fresh() });
    spy.mockRestore();
    expect(refused.status).toBe(403);
    expect(accounts.invitations).toHaveLength(links);
    expect(accounts.removed).toHaveLength(removed + 2);
    const after = await counts();
    expect([after.users, after.roles]).toEqual([before.users, before.roles]);
  });

  it('5. adresse déjà connue : 409 CONFLICT_STATE au même corps, sans écho de l’adresse', async () => {
    const email = fresh();
    expect((await invite(boss.person, m1, { display_name: 'Première', email })).status).toBe(201);
    const a = await invite(boss.person, m1, { display_name: 'Seconde', email });
    const b = await invite(boss.person, m1, {
      display_name: 'Troisième',
      email: email.toUpperCase(),
    });
    for (const res of [a, b]) {
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('CONFLICT_STATE');
      expect(res.text).not.toContain(email);
    }
    expect(same(a.body)).toEqual(same(b.body));
  });

  it('6. réauth périmée : 401 REAUTH_REQUIRED avant tout effet, clé d’idempotence libre', async () => {
    const before = await counts();
    const key = randomUUID();
    const calls = [
      () =>
        send('post', stale, `/merchants/${m1}/admins`, { display_name: 'X', email: fresh() }, key),
      () =>
        send(
          'post',
          stale,
          `/merchants/${m1}/admins/${second.assignmentId}/invitation`,
          undefined,
          key,
        ),
      () =>
        send(
          'post',
          stale,
          `/merchants/${m1}/admins/${second.assignmentId}/remove`,
          undefined,
          key,
        ),
    ];
    for (const call of calls) {
      const res = await call();
      expect([res.status, res.body.code]).toEqual([401, 'REAUTH_REQUIRED']);
    }
    expect(await counts()).toEqual(before);
    // La clé n'a pas été consommée : un jeton frais la reprend.
    const ok = await send(
      'post',
      boss.person.token,
      `/merchants/${m1}/admins/${second.assignmentId}/invitation`,
      undefined,
      key,
    );
    expect(ok.status).toBe(200);
  });

  it('7. idempotence : même clé deux fois = un effet ; autre corps = IDEMPOTENCY_KEY_REUSED ; sans clé = 400', async () => {
    const email = fresh();
    const key = randomUUID();
    const first = await invite(boss.person, m1, { display_name: 'Idem', email }, key);
    const links = accounts.invitations.length;
    const again = await invite(boss.person, m1, { display_name: 'Idem', email }, key);
    expect(first.status).toBe(201);
    expect(again.status).toBe(201);
    expect(again.headers['idempotency-replayed']).toBe('true');
    expect(again.body).toEqual(first.body);
    expect(accounts.invitations).toHaveLength(links);
    const reused = await invite(boss.person, m1, { display_name: 'Autre', email: fresh() }, key);
    expect(reused.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
    for (const call of [
      () => invite(boss.person, m1, { display_name: 'Sans clé', email: fresh() }, null),
      () => resend(boss.person, m1, second.assignmentId, null),
      () => remove(boss.person, m1, second.assignmentId, null),
    ])
      expect((await call()).status).toBe(400);
  });

  it('8. portée : 404 identique hors commerçant ; autres rôles 403 ; aucun effet', async () => {
    const before = await counts();
    const links = accounts.invitations.length;
    const unknown = await invite(boss.person, randomUUID(), { display_name: 'X', email: fresh() });
    expect(unknown.status).toBe(404);
    const attempts: Array<[TestPerson, string]> = [
      [boss.person, m2],
      [boss.person, mB],
      [foreign.person, m1],
      [other.person, m1],
    ];
    for (const [who, merchant] of attempts) {
      const res = await invite(who, merchant, { display_name: 'X', email: fresh() });
      expect(res.status).toBe(404);
      expect(same(res.body)).toEqual(same(unknown.body));
      const r = await resend(who, merchant, second.assignmentId);
      expect([r.status, same(r.body)]).toEqual([404, same(unknown.body)]);
      const d = await remove(who, merchant, second.assignmentId);
      expect([d.status, same(d.body)]).toEqual([404, same(unknown.body)]);
    }
    const malformed = await invite(boss.person, 'pas-un-uuid', {
      display_name: 'X',
      email: fresh(),
    });
    expect([malformed.status, same(malformed.body)]).toEqual([404, same(unknown.body)]);
    for (const who of [
      w.operatorAdminA,
      w.organizerAdminA,
      w.supervisorA,
      w.cashierA,
      w.platformAdmin,
    ]) {
      expect((await invite(who, m1, { display_name: 'X', email: fresh() })).status).toBe(403);
      expect((await resend(who, m1, second.assignmentId)).status).toBe(403);
      expect((await remove(who, m1, second.assignmentId)).status).toBe(403);
    }
    const after = await counts();
    expect([after.users, after.roles]).toEqual([before.users, before.roles]);
    expect(accounts.invitations).toHaveLength(links);
  });

  it('9. relance : 200, un lien, audit ; refus et 404 comme l’opération générique', async () => {
    const target = await makeAdmin(w.ops.a, m1, 'Relancée');
    const links = accounts.invitations.length;
    const res = await resend(boss.person, m1, target.assignmentId);
    expect(res.status).toBe(200);
    expect(contractViolations('MerchantAdmin', res.body)).toEqual([]);
    expect(accounts.invitations).toEqual([
      ...accounts.invitations.slice(0, links),
      target.person.subject,
    ]);
    const audit = await withOwner(
      async (db) =>
        (
          await db.query(
            `SELECT 1 FROM audit_log WHERE action = 'USER_INVITATION_SENT' AND object_id = $1`,
            [target.person.userId],
          )
        ).rowCount,
    );
    expect(audit).toBe(1);
    // Soi-même.
    expect((await resend(boss.person, m1, boss.assignmentId)).status).toBe(403);
    // 404 identiques : autre commerçant, inconnue, retirée, personne désactivée.
    const gone = await makeAdmin(w.ops.a, m1, 'Retirée');
    await withOwner((db) =>
      db.query(`UPDATE role_assignment SET revoked_at = now(), revoked_by = $2 WHERE id = $1`, [
        gone.assignmentId,
        boss.person.userId,
      ]),
    );
    const disabled = await makeAdmin(w.ops.a, m1, 'Désactivée');
    await withOwner((db) =>
      db.query(`UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id = $1`, [
        disabled.person.userId,
      ]),
    );
    const reference = await resend(boss.person, m1, randomUUID());
    expect(reference.status).toBe(404);
    for (const id of [
      other.assignmentId,
      gone.assignmentId,
      disabled.assignmentId,
      'pas-un-uuid',
    ]) {
      const r = await resend(boss.person, m1, id);
      expect([r.status, same(r.body)]).toEqual([404, same(reference.body)]);
    }
    // Autre rôle non géré, sans e-mail, autre serveur d'identité.
    const mixed = await makeAdmin(w.ops.a, m1, 'Mixte', { extraRole: true });
    const mixedRes = await resend(boss.person, m1, mixed.assignmentId);
    expect([mixedRes.status, mixedRes.body.code]).toEqual([403, 'USER_HAS_OTHER_MANAGERS']);
    const noMail = await makeAdmin(w.ops.a, m1, 'Sans mail', { email: null });
    expect((await resend(boss.person, m1, noMail.assignmentId)).status).toBe(422);
    const foreignAssignment = await withOwner(async (db) => {
      const user = await db.query<{ id: string }>(
        `INSERT INTO app_user (operator_id, issuer, subject, email, display_name)
         VALUES ($1, 'https://autre.test', $2, $3, 'Autre serveur') RETURNING id`,
        [w.ops.a, `sub-${randomUUID()}`, fresh()],
      );
      const ra = await db.query<{ id: string }>(
        `INSERT INTO role_assignment (user_id, role, scope_type, scope_id)
         VALUES ($1, 'MERCHANT_ADMIN', 'MERCHANT', $2) RETURNING id`,
        [user.rows[0]!.id, m1],
      );
      return ra.rows[0]!.id;
    });
    expect((await resend(boss.person, m1, foreignAssignment)).status).toBe(409);
  });

  it('10. retrait : attribution révoquée seule, personne et autres rôles intacts, audit, rejeu', async () => {
    const target = await makeAdmin(w.ops.a, m1, 'À retirer', { extraRole: false });
    await withOwner((db) =>
      db.query(
        `INSERT INTO role_assignment (user_id, role, scope_type, scope_id) VALUES ($1, 'MERCHANT_ADMIN', 'MERCHANT', $2)`,
        [target.person.userId, m2],
      ),
    );
    const key = randomUUID();
    const res = await remove(boss.person, m1, target.assignmentId, key);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ can_remove: false, can_resend_invitation: false });
    const state = await withOwner(async (db) => ({
      user: (await db.query(`SELECT status FROM app_user WHERE id = $1`, [target.person.userId]))
        .rows[0],
      roles: (
        await db.query(
          `SELECT scope_id, revoked_at, revoked_by FROM role_assignment WHERE user_id = $1 ORDER BY scope_id`,
          [target.person.userId],
        )
      ).rows,
      audit: (
        await db.query(
          `SELECT actor_role FROM audit_log WHERE action = 'ROLE_REVOKED' AND object_id = $1`,
          [target.assignmentId],
        )
      ).rows,
    }));
    expect(state.user.status).toBe('ACTIVE');
    const revoked = state.roles.find((r: { scope_id: string }) => r.scope_id === m1);
    const kept = state.roles.find((r: { scope_id: string }) => r.scope_id === m2);
    expect(revoked.revoked_by).toBe(boss.person.userId);
    expect(revoked.revoked_at).not.toBeNull();
    expect(kept.revoked_at).toBeNull();
    expect(state.audit).toEqual([{ actor_role: 'MERCHANT_ADMIN' }]);
    const names = ((await list(boss.person, m1)).body.data as { display_name: string }[]).map(
      (a) => a.display_name,
    );
    expect(names).not.toContain('À retirer');
    // Rejeu de la même clé : même réponse ; nouvelle clé : déjà retirée = 404.
    const replay = await remove(boss.person, m1, target.assignmentId, key);
    expect(replay.status).toBe(200);
    expect(replay.body).toEqual(res.body);
    expect((await remove(boss.person, m1, target.assignmentId)).status).toBe(404);
    // Soi-même.
    expect((await remove(boss.person, m1, boss.assignmentId)).status).toBe(403);
  });

  it('11. liste : liste blanche exacte, indicateurs calculés par le serveur', async () => {
    const res = await list(boss.person, m1);
    expect(res.status).toBe(200);
    expect(contractViolations('MerchantAdminPage', res.body)).toEqual([]);
    const rows = res.body.data as Array<Record<string, unknown>>;
    for (const row of rows)
      expect(Object.keys(row).sort()).toEqual([
        'assignment_id',
        'can_remove',
        'can_resend_invitation',
        'display_name',
        'granted_at',
        'is_self',
      ]);
    const me = rows.find((r) => r.assignment_id === boss.assignmentId)!;
    expect(me).toMatchObject({ is_self: true, can_remove: false, can_resend_invitation: false });
    const him = rows.find((r) => r.assignment_id === second.assignmentId)!;
    expect(him).toMatchObject({ is_self: false, can_remove: true, can_resend_invitation: true });
    const text = JSON.stringify(res.body);
    for (const secret of [
      boss.person.userId,
      second.person.userId,
      boss.person.subject,
      '@test.local',
    ])
      expect(text).not.toContain(secret);
    // Un seul autre administrateur actif que l'appelant : on ne peut pas retirer le dernier des deux... mais
    // `can_remove` compte les administrateurs restants hors la cible (ici l'appelant reste).
    expect((await list(boss.person, m2)).status).toBe(404);
    // Commerçant à deux administrateurs : retirer l'un laisse l'autre ; commerçant à un seul : personne à retirer.
    const solo = await makeAdmin(w.ops.a, m2, 'Solo');
    expect(solo.assignmentId).toBeDefined();
    const soloRows = (await list(other.person, m2)).body.data as Array<Record<string, unknown>>;
    expect(soloRows.find((r) => r.assignment_id === other.assignmentId)).toMatchObject({
      can_remove: false,
    });
    expect(soloRows.find((r) => r.assignment_id === solo.assignmentId)).toMatchObject({
      can_remove: true,
    });
  });
  it('12. commerçant interne (ADR-284) : liste et trois opérations rendent le même 404 qu’un commerçant inconnu', async () => {
    const internal = randomUUID();
    const admin = await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, parent_id)
         VALUES ($1, 'MERCHANT', $2, 'Commerçant interne', $3)`,
        [internal, w.ops.a, w.ids.organizerA],
      );
      await db.query(
        `INSERT INTO merchant_participation (operator_id, event_id, merchant_id, link_type)
         VALUES ($1, $2, $3, 'INTERNAL')`,
        [w.ops.a, w.ids.eventA, internal],
      );
      return makeAdmin(w.ops.a, internal, 'Admin interne');
    });
    const second = await makeAdmin(w.ops.a, internal, 'Second interne');
    const before = await counts();
    const links = accounts.invitations.length;
    const unknown = await invite(admin.person, randomUUID(), { display_name: 'X', email: fresh() });
    expect(unknown.status).toBe(404);
    const calls = [
      await list(admin.person, internal),
      await invite(admin.person, internal, { display_name: 'X', email: fresh() }),
      await invite(admin.person, internal, { display_name: 'X' }),
      await resend(admin.person, internal, second.assignmentId),
      await remove(admin.person, internal, second.assignmentId),
    ];
    for (const res of calls) {
      expect(res.status).toBe(404);
      expect(same(res.body)).toEqual(same(unknown.body));
    }
    const after = await counts();
    expect([after.users, after.roles]).toEqual([before.users, before.roles]);
    expect(accounts.invitations).toHaveLength(links);
  });
  it('13. OP-N352 (dette nommée, ADR-382) : `grantRole` attribue encore MERCHANT_ADMIN sur un commerçant interne, mais cette personne reste sans effet par MCH-08', async () => {
    const internal = randomUUID();
    const person = await withOwner(async (db) => {
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, parent_id)
         VALUES ($1, 'MERCHANT', $2, 'Commerçant interne (grantRole)', $3)`,
        [internal, w.ops.a, w.ids.organizerA],
      );
      await db.query(
        `INSERT INTO merchant_participation (operator_id, event_id, merchant_id, link_type)
         VALUES ($1, $2, $3, 'INTERNAL')`,
        [w.ops.a, w.ids.eventA, internal],
      );
      // Une personne de la descendance de l'organisateur (superviseur de l'événement) : seule portée où il l'attribue.
      return w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'SUPERVISOR', scopeType: 'EVENT', scopeId: w.ids.eventA }],
      });
    });
    const grant = (scopeId: string) =>
      send(
        'post',
        w.organizerAdminA.token,
        `/operators/${w.ops.a}/users/${person.userId}/role-assignments`,
        {
          role: 'MERCHANT_ADMIN',
          scope_type: 'MERCHANT',
          scope_id: scopeId,
        },
      );
    // LIMITE ACCEPTÉE (à lever par la mission ultérieure : refus `404` dans `grantRole`) : l'attribution passe.
    // Ce test échoue si la limite change : le refus venu, inverser l'attente ci-dessous et retirer OP-N352.
    const granted = await grant(internal);
    expect([granted.status, granted.body.code]).toEqual([201, undefined]);
    // La limite ne s'élargit pas : cette personne n'agit toujours pas par MCH-08 sur ce commerçant (même 404).
    const unknown = await invite(person, randomUUID(), { display_name: 'X', email: fresh() });
    const viaInternal = await invite(person, internal, {
      display_name: 'X',
      email: fresh(),
    });
    expect(viaInternal.status).toBe(404);
    expect(same(viaInternal.body)).toEqual(same(unknown.body));
  });
});
