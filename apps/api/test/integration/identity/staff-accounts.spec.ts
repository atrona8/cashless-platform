// Intégration : `createStaffAccount` (ADR-346) avec le faux serveur d'identité et le faux des comptes : compte créé puis
// personne enregistrée sous l'émetteur de l'API, mot de passe rendu une fois et jamais conservé (registre, audit),
// renvoi de la même clé = 409, compte existant = 409 sans écriture, serveur indisponible = 503 sans écriture,
// compensation quand l'enregistrement échoue, droits et isolement.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { APP_CONFIG, type AppConfig } from '../../../src/config/config';
import {
  FakeIdentityAccounts,
  IDENTITY_ACCOUNTS,
} from '../../../src/identity/staff-accounts/identity-accounts';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { FakeIdp, type TestPerson } from '../../support/fake-idp';
import { createOperators, type Operators } from '../transverse/fixtures';

describe('createStaffAccount', () => {
  let idp: FakeIdp;
  let app: INestApplication;
  let ops: Operators;
  let issuer: string;
  const accounts = new FakeIdentityAccounts();
  let opAdminA: TestPerson;
  let opAdminB: TestPerson;
  let cashier: TestPerson;

  beforeAll(async () => {
    idp = await FakeIdp.create();
    ops = await createOperators();
    await withOwner(async (db) => {
      opAdminA = await idp.createPerson(db, {
        operatorId: ops.a,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: ops.a }],
      });
      opAdminB = await idp.createPerson(db, {
        operatorId: ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: ops.b }],
      });
      // Sans rôle d'administration (aucune attribution).
      cashier = await idp.createPerson(db, { operatorId: ops.a, roles: [] });
    });
    app = await createTestApp({
      identity: idp,
      overrides: [{ provide: IDENTITY_ACCOUNTS, useValue: accounts }],
    });
    issuer = app.get<AppConfig>(APP_CONFIG, { strict: false }).oidc.issuer;
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    accounts.behavior = 'OK';
  });

  const path = (operatorId: string) => `/v1/operators/${operatorId}/staff-accounts`;
  const post = (
    who: TestPerson,
    body: object,
    key: string = randomUUID(),
    operatorId = ops.a,
    requestId = randomUUID(),
  ) =>
    request(app.getHttpServer())
      .post(path(operatorId))
      .set('Authorization', `Bearer ${who.token}`)
      .set('Idempotency-Key', key)
      .set('X-Request-Id', requestId)
      .send(body);
  const code = (res: request.Response) => (JSON.parse(res.text) as { code?: string }).code;
  const usersWithEmail = (email: string) =>
    withOwner(
      async (db) =>
        (await db.query('SELECT 1 FROM app_user WHERE email = $1', [email])).rowCount ?? 0,
    );

  it('201 : compte créé, personne enregistrée sous l’émetteur de l’API, sans rôle ; mot de passe ni conservé ni audité', async () => {
    const email = `awa-${randomUUID()}@festival.test`;
    const requestId = randomUUID();
    const key = randomUUID();
    const res = await post(
      opAdminA,
      { display_name: 'Awa Ndiaye', email: email.toUpperCase() },
      key,
      ops.a,
      requestId,
    );
    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/v1/operators/${ops.a}/users/${res.body.user.user_id}`);
    const created = accounts.accounts.get(email)!;
    expect(created.account).toMatchObject({ login: email, email, displayName: 'Awa Ndiaye' });
    expect(res.body).toMatchObject({
      login: email,
      temporary_password: created.account.temporaryPassword,
      user: {
        operator_id: ops.a,
        issuer,
        subject: created.subject,
        email,
        phone: null,
        display_name: 'Awa Ndiaye',
        status: 'ACTIVE',
        role_assignments: [],
      },
    });
    const password = res.body.temporary_password as string;
    expect(password).toHaveLength(16);
    const stored = await withOwner(async (db) => {
      const audit = await db.query(
        `SELECT action, actor_role, object_id, a.*::text AS line FROM audit_log a WHERE request_id = $1`,
        [requestId],
      );
      const registry = await db.query(`SELECT r.*::text AS line FROM api_idempotency r`);
      return { audit: audit.rows, registry: registry.rows.map((r) => r.line as string) };
    });
    expect(stored.audit).toHaveLength(1);
    expect(stored.audit[0]).toMatchObject({
      action: 'USER_CREATED',
      actor_role: 'OPERATOR_ADMIN',
      object_id: res.body.user.user_id,
    });
    expect(JSON.stringify(stored.audit)).not.toContain(password);
    expect(stored.registry.join('\n')).not.toContain(password);

    // Même clé renvoyée : 409, jamais la réponse d'origine, aucun second compte.
    const replay = await post(opAdminA, { display_name: 'Awa Ndiaye', email }, key);
    expect(replay.status).toBe(409);
    expect(replay.text).not.toContain(password);
    expect(await usersWithEmail(email)).toBe(1);
  });

  it('téléphone seul : identifiant = téléphone', async () => {
    const phone = `+2217${String(Date.now()).slice(-8)}`;
    const res = await post(opAdminA, { display_name: 'Moussa', phone });
    expect(res.status).toBe(201);
    expect(res.body.login).toBe(phone);
    expect(res.body.user.phone).toBe(phone);
  });

  it('compte déjà présent sur le serveur d’identité : 409 CONFLICT_STATE, rien d’enregistré', async () => {
    const email = `deja-${randomUUID()}@festival.test`;
    await accounts.create({ login: email, email, displayName: 'X', temporaryPassword: 'x' });
    const res = await post(opAdminA, { display_name: 'Déjà là', email });
    expect(res.status).toBe(409);
    expect(code(res)).toBe('CONFLICT_STATE');
    expect(await usersWithEmail(email)).toBe(0);
  });

  it('serveur d’identité indisponible : 503, rien d’enregistré ; la même clé peut être renvoyée', async () => {
    const email = `panne-${randomUUID()}@festival.test`;
    const key = randomUUID();
    accounts.behavior = 'UNAVAILABLE';
    const res = await post(opAdminA, { display_name: 'Panne', email }, key);
    expect(res.status).toBe(503);
    expect(code(res)).toBe('SERVICE_UNAVAILABLE');
    expect(await usersWithEmail(email)).toBe(0);
    accounts.behavior = 'OK';
    const again = await post(opAdminA, { display_name: 'Panne', email }, key);
    expect(again.status).toBe(201);
  });

  it('enregistrement refusé après la création du compte : le compte créé est supprimé (compensation)', async () => {
    const email = `doublon-${randomUUID()}@festival.test`;
    const removedBefore = accounts.removed.length;
    // Même sujet que la personne existante : la base refuse (émetteur, sujet) en double.
    const subject = opAdminA.subject;
    const original = accounts.create.bind(accounts);
    accounts.create = async (account) => {
      await original(account);
      accounts.accounts.get(account.login)!.subject = subject;
      return { subject };
    };
    try {
      const res = await post(opAdminA, { display_name: 'Doublon', email });
      expect(res.status).toBe(409);
    } finally {
      accounts.create = original;
    }
    expect(accounts.removed.slice(removedBefore)).toEqual([subject]);
    expect(accounts.accounts.has(email)).toBe(false);
  });

  it('400 : ni e-mail ni téléphone, téléphone mal formé, nom absent ; aucun compte créé', async () => {
    const before = accounts.accounts.size;
    for (const body of [
      { display_name: 'Sans contact' },
      { display_name: 'Tel', phone: '770000000' },
      { email: `x-${randomUUID()}@festival.test` },
    ]) {
      const res = await post(opAdminA, body);
      expect([400, 422]).toContain(res.status);
    }
    expect(accounts.accounts.size).toBe(before);
  });

  it('droits : personne sans rôle d’administration 403 ; prestataire d’un autre : 404 ; aucun compte créé', async () => {
    const before = accounts.accounts.size;
    const email = `refus-${randomUUID()}@festival.test`;
    expect((await post(cashier, { display_name: 'R', email })).status).toBe(403);
    expect((await post(opAdminB, { display_name: 'R', email }, randomUUID(), ops.a)).status).toBe(
      404,
    );
    expect(accounts.accounts.size).toBe(before);
  });
});
