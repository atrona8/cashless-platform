// Intégration : désactiver et réactiver une personne (mission E, WP05 ; FR-007, NFR-001, NFR-003, FR-017, récit 4) :
// qui gère TOUS les rôles ou l'OPERATOR_ADMIN du prestataire, refus nommé sans lister, jamais soi-même, dernier
// OPERATOR_ADMIN protégé, 401 à la requête suivante, sessions de terminal fermées, serveur d'identité suivi APRÈS la
// validation et jamais source de vérité, réactivation qui ne ressuscite aucun rôle retiré, aucun oracle d'existence.
import { randomInt, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { StaffMirrorReconcileWorker } from '../../../src/identity/staff-mirror/staff-mirror-reconcile.worker';
import { MaintenanceProcessModule } from '../../../src/processes/maintenance.module';
import {
  FakeIdentityAccounts,
  IDENTITY_ACCOUNTS,
  type AccountTarget,
} from '../../../src/identity/staff-accounts/identity-accounts';
import {
  FakeTerminalIdentity,
  TERMINAL_IDENTITY,
} from '../../../src/identity/staff-accounts/terminal-identity';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { FakeIdp, type TestPerson } from '../../support/fake-idp';
import { createOperators, type Operators } from '../transverse/fixtures';

/** Faux qui note, à chaque appel, l'état de la personne EN BASE (validée ou non) : la base passe avant. */
class RecordingAccounts extends FakeIdentityAccounts {
  readonly calls: Array<{
    subject: string;
    enabled: boolean;
    dbStatus: string;
    platform: boolean;
  }> = [];

  override async setEnabled(
    subject: string,
    enabled: boolean,
    target: AccountTarget,
  ): Promise<void> {
    const dbStatus = await withOwner(
      async (db) =>
        (
          await db.query<{ status: string }>('SELECT status FROM app_user WHERE subject = $1', [
            subject,
          ])
        ).rows[0]?.status ?? 'ABSENT',
    );
    this.calls.push({ subject, enabled, dbStatus, platform: target.platformAdmin });
    if (this.behavior === 'UNAVAILABLE') throw new Error('serveur d’identité indisponible');
  }
}

describe('désactiver et réactiver une personne', () => {
  let idp: FakeIdp;
  let app: INestApplication;
  let ops: Operators;
  const accounts = new RecordingAccounts();
  const ids = {
    org1: randomUUID(),
    event1: randomUUID(),
    merchant1: randomUUID(),
    merchant2: randomUUID(),
    device: randomUUID(),
  };
  let platform: TestPerson;
  let opAdminA: TestPerson;
  let opAdminA2: TestPerson;
  let opAdminB: TestPerson;
  let orgAdmin1: TestPerson;
  let orgAdminOther: TestPerson;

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
      const org2 = randomUUID();
      await db.query(
        `INSERT INTO party (id, kind, operator_id, legal_name, country_code, parent_id) VALUES
           ($1, 'ORGANIZER', $4, 'Organisateur 1', 'SN', NULL), ($5, 'ORGANIZER', $4, 'Organisateur 2', 'SN', NULL),
           ($2, 'MERCHANT', $4, 'Commerçant 1', 'SN', $1), ($3, 'MERCHANT', $4, 'Commerçant 2', 'SN', $5)`,
        [ids.org1, ids.merchant1, ids.merchant2, ops.a, org2],
      );
      await db.query('UPDATE party SET parent_id = $1 WHERE id = $2', [ids.org1, ids.merchant1]);
      await db.query('UPDATE party SET parent_id = $1 WHERE id = $2', [org2, ids.merchant2]);
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder)
         VALUES ($1, $2, $3, 'Festival 1', 'XOF', 'Africa/Dakar', $4, 'ORGANIZER')`,
        [ids.event1, ops.a, ids.org1, jurisdiction],
      );
      await db.query(
        `INSERT INTO device (id, operator_id, kind, app_mode, event_id, serial)
         VALUES ($1, $2, 'POS', 'CATALOG_POS', $3, $4)`,
        [ids.device, ops.a, ids.event1, `LC-${randomUUID()}`],
      );
      platform = await idp.createPerson(db, {
        operatorId: null,
        roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }],
      });
      opAdminA = await idp.createPerson(db, {
        operatorId: ops.a,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: ops.a }],
      });
      opAdminA2 = await idp.createPerson(db, {
        operatorId: ops.a,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: ops.a }],
      });
      opAdminB = await idp.createPerson(db, {
        operatorId: ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: ops.b }],
      });
      orgAdmin1 = await idp.createPerson(db, {
        operatorId: ops.a,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: ids.org1 }],
      });
      orgAdminOther = await idp.createPerson(db, {
        operatorId: ops.a,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: org2 }],
      });
    });
    app = await createTestApp({
      identity: idp,
      overrides: [{ provide: IDENTITY_ACCOUNTS, useValue: accounts }],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    accounts.behavior = 'OK';
    accounts.calls.length = 0;
  });

  const http = () => request(app.getHttpServer());
  const act = (
    who: { token: string },
    verb: 'disable' | 'enable',
    userId: string,
    operatorId = ops.a,
    key: string = randomUUID(),
  ) =>
    http()
      .post(`/v1/operators/${operatorId}/users/${userId}/${verb}`)
      .set('Authorization', `Bearer ${who.token}`)
      .set('Idempotency-Key', key)
      .set('X-Request-Id', randomUUID());
  const code = (res: request.Response) => (JSON.parse(res.text) as { code?: string }).code;
  const statusOf = (userId: string) =>
    withOwner(
      async (db) =>
        (await db.query<{ status: string }>('SELECT status FROM app_user WHERE id = $1', [userId]))
          .rows[0]!.status,
    );

  /** Personne du prestataire A avec des rôles ; rend aussi un jeton de sa part. */
  const person = (
    roles: Array<{
      role: 'CASHIER' | 'MERCHANT_ADMIN' | 'OPERATOR_ADMIN';
      scopeType: string;
      scopeId: string;
    }>,
  ) =>
    withOwner((db) =>
      idp.createPerson(db, {
        operatorId: ops.a,
        roles: roles as never,
      }),
    );
  const cashier = () => person([{ role: 'CASHIER', scopeType: 'EVENT', scopeId: ids.event1 }]);

  it('OPERATOR_ADMIN : 200, audit USER_DISABLED, 401 à la requête suivante, sessions de terminal fermées', async () => {
    const target = await cashier();
    const jti = `jti-${randomUUID()}`;
    await withOwner((db) =>
      db.query(
        `INSERT INTO staff_session (jti, operator_id, user_id, device_id, expires_at)
         VALUES ($1, $2, $3, $4, clock_timestamp() + interval '1 hour')`,
        [jti, ops.a, target.userId, ids.device],
      ),
    );
    const before = await http()
      .get(`/v1/operators/${ops.a}/users`)
      .set('Authorization', `Bearer ${target.token}`);
    expect(before.status).toBe(403); // authentifiée, sans droit d'administration
    const res = await act(opAdminA, 'disable', target.userId);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'DISABLED', disabled_at: expect.any(String) });
    // NFR-003 : 0 requête acceptée après la réponse.
    const after = await http()
      .get(`/v1/operators/${ops.a}/users`)
      .set('Authorization', `Bearer ${target.token}`);
    expect(after.status).toBe(401);
    const stored = await withOwner(async (db) => ({
      session: (
        await db.query('SELECT revoked_at, revoked_reason FROM staff_session WHERE jti = $1', [jti])
      ).rows[0],
      audit: (
        await db.query(
          `SELECT action, actor_id, actor_role FROM audit_log WHERE object_id = $1 AND action = 'USER_DISABLED'`,
          [target.userId],
        )
      ).rows,
    }));
    expect(stored.session).toMatchObject({ revoked_reason: 'USER_DISABLED' });
    expect(stored.session.revoked_at).not.toBeNull();
    expect(stored.audit).toEqual([
      { action: 'USER_DISABLED', actor_id: opAdminA.userId, actor_role: 'OPERATOR_ADMIN' },
    ]);
    // Déjà désactivée : 409.
    expect(code(await act(opAdminA, 'disable', target.userId))).toBe('CONFLICT_STATE');
  });

  it('serveur d’identité suivi APRÈS la validation de la base (jamais avant), désactivation puis réactivation', async () => {
    const target = await cashier();
    expect((await act(opAdminA, 'disable', target.userId)).status).toBe(200);
    expect(accounts.calls).toEqual([
      { subject: target.subject, enabled: false, dbStatus: 'DISABLED', platform: false },
    ]);
    expect((await act(opAdminA, 'enable', target.userId)).status).toBe(200);
    expect(accounts.calls[1]).toEqual({
      subject: target.subject,
      enabled: true,
      dbStatus: 'ACTIVE',
      platform: false,
    });
  });

  it('serveur d’identité en échec : la réponse reste 200 et la base fait foi (401 ensuite)', async () => {
    const target = await cashier();
    accounts.behavior = 'UNAVAILABLE';
    const res = await act(opAdminA, 'disable', target.userId);
    expect(res.status).toBe(200);
    expect(await statusOf(target.userId)).toBe('DISABLED');
    const after = await http()
      .get(`/v1/operators/${ops.a}/users`)
      .set('Authorization', `Bearer ${target.token}`);
    expect(after.status).toBe(401);
  });

  const pendingOf = (userId: string) =>
    withOwner(
      async (db) =>
        (
          await db.query<{ kc_sync_pending: boolean }>(
            'SELECT kc_sync_pending FROM app_user WHERE id = $1',
            [userId],
          )
        ).rows[0]!.kc_sync_pending,
    );

  it('réactivation et serveur d’identité en échec : succès rendu, marque posée dans la transaction, rattrapée par le travailleur (RISK-2)', async () => {
    const target = await cashier();
    expect((await act(opAdminA, 'disable', target.userId)).status).toBe(200);
    expect(await pendingOf(target.userId)).toBe(false);
    accounts.behavior = 'UNAVAILABLE';
    const res = await act(opAdminA, 'enable', target.userId);
    expect(res.status).toBe(200);
    expect(await statusOf(target.userId)).toBe('ACTIVE');
    expect(await pendingOf(target.userId)).toBe(true);
    // Travailleur de rapprochement (rôle cashless_maint), serveur d'identité de nouveau joignable.
    accounts.behavior = 'OK';
    accounts.calls.length = 0;
    const maintenance = await Test.createTestingModule({ imports: [MaintenanceProcessModule] })
      .overrideProvider(IDENTITY_ACCOUNTS)
      .useValue(accounts)
      .compile();
    try {
      await maintenance.init();
      const worker = maintenance.get(StaffMirrorReconcileWorker);
      await worker.runOnce();
      expect(accounts.calls).toContainEqual({
        subject: target.subject,
        enabled: true,
        dbStatus: 'ACTIVE',
        platform: false,
      });
      expect(await pendingOf(target.userId)).toBe(false);
      // Audit écrit par la base (app_user_clear_kc_sync), une seule ligne, acteur absent, origine maintenance.
      const auditRows = () =>
        withOwner(
          async (db) =>
            (
              await db.query<{ actor_id: string | null; origin: string }>(
                `SELECT actor_id, origin FROM audit_log
                  WHERE object_id = $1 AND action = 'USER_KC_SYNC_RECOVERED'`,
                [target.userId],
              )
            ).rows,
        );
      expect(await auditRows()).toEqual([{ actor_id: null, origin: 'maintenance' }]);
      // Rattrapé : un tour de plus n'appelle plus rien pour elle.
      accounts.calls.length = 0;
      await worker.runOnce();
      expect(accounts.calls.filter((c) => c.subject === target.subject)).toHaveLength(0);
      expect(await auditRows()).toHaveLength(1); // pas de seconde ligne au tour suivant
    } finally {
      await maintenance.close();
    }
  });

  it('désactivée entre la marque et la passe du travailleur : jamais réactivée sur le serveur d’identité', async () => {
    const target = await cashier();
    expect((await act(opAdminA, 'disable', target.userId)).status).toBe(200);
    accounts.behavior = 'UNAVAILABLE';
    expect((await act(opAdminA, 'enable', target.userId)).status).toBe(200);
    expect(await pendingOf(target.userId)).toBe(true);
    expect((await act(opAdminA, 'disable', target.userId)).status).toBe(200);
    expect(await pendingOf(target.userId)).toBe(false); // une désactivation efface la marque
    accounts.behavior = 'OK';
    accounts.calls.length = 0;
    const maintenance = await Test.createTestingModule({ imports: [MaintenanceProcessModule] })
      .overrideProvider(IDENTITY_ACCOUNTS)
      .useValue(accounts)
      .compile();
    try {
      await maintenance.init();
      await maintenance.get(StaffMirrorReconcileWorker).runOnce();
    } finally {
      await maintenance.close();
    }
    expect(accounts.calls.filter((c) => c.subject === target.subject && c.enabled)).toHaveLength(0);
  });

  it('gestionnaire partiel : 403 USER_HAS_OTHER_MANAGERS sans lister les autres rôles ; rien n’est écrit', async () => {
    // L'ORGANIZER_ADMIN gère le CASHIER de son événement, pas le MERCHANT_ADMIN d'un autre commerçant.
    const mixed = await person([
      { role: 'CASHIER', scopeType: 'EVENT', scopeId: ids.event1 },
      { role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: ids.merchant2 },
    ]);
    const res = await act(orgAdmin1, 'disable', mixed.userId);
    expect(res.status).toBe(403);
    expect(code(res)).toBe('USER_HAS_OTHER_MANAGERS');
    for (const leak of ['MERCHANT_ADMIN', 'CASHIER', 'OPERATOR_ADMIN', ids.merchant2, ids.event1])
      expect(res.text).not.toContain(leak);
    expect(await statusOf(mixed.userId)).toBe('ACTIVE');
    expect(accounts.calls).toHaveLength(0);
    // L'OPERATOR_ADMIN du prestataire le peut, sur les mêmes rôles.
    expect((await act(opAdminA, 'disable', mixed.userId)).status).toBe(200);
  });

  it('ORGANIZER_ADMIN gère tous les rôles de la personne : 200 ; un autre organisateur : 403', async () => {
    const target = await cashier();
    expect((await act(orgAdminOther, 'disable', target.userId)).status).toBe(403);
    expect(await statusOf(target.userId)).toBe('ACTIVE');
    expect((await act(orgAdmin1, 'disable', target.userId)).status).toBe(200);
    expect(await statusOf(target.userId)).toBe('DISABLED');
  });

  it('jamais soi-même ; un OPERATOR_ADMIN peut désactiver un autre OPERATOR_ADMIN', async () => {
    for (const verb of ['disable', 'enable'] as const) {
      const own = await act(opAdminA, verb, opAdminA.userId);
      expect([own.status, code(own)]).toEqual([403, 'FORBIDDEN']); // jamais « autres gestionnaires »
    }
    expect(await statusOf(opAdminA.userId)).toBe('ACTIVE');
    const second = await person([
      { role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: ops.a },
    ]);
    expect((await act(opAdminA, 'disable', second.userId)).status).toBe(200);
    expect((await act(orgAdmin1, 'disable', opAdminA2.userId)).status).toBe(403);
    expect(code(await act(orgAdmin1, 'disable', opAdminA2.userId))).toBe('FORBIDDEN'); // invisible: refus générique
  });

  it('dernier OPERATOR_ADMIN actif du prestataire : 409 CONFLICT_STATE (CL086), rien n’est écrit', async () => {
    const res = await act(platform, 'disable', opAdminB.userId, ops.b);
    expect(res.status).toBe(409);
    expect(code(res)).toBe('CONFLICT_STATE');
    expect(await statusOf(opAdminB.userId)).toBe('ACTIVE');
    expect(accounts.calls).toHaveLength(0);
  });

  it('une personne de la plateforme n’est jamais désactivable par la route d’un prestataire', async () => {
    const res = await act(opAdminA, 'disable', platform.userId);
    expect(res.status).toBe(403);
    expect(await statusOf(platform.userId)).toBe('ACTIVE');
    expect((await act(platform, 'disable', platform.userId)).status).toBe(403);
    expect(accounts.calls).toHaveLength(0);
  });

  it('sans oracle : inconnue, hors prestataire et hors descendance rendent le même refus (code, corps)', async () => {
    const target = await cashier();
    const strip = (res: request.Response) => ({ ...res.body, instance: 0 }) as object;
    const unknown = await act(orgAdminOther, 'disable', randomUUID());
    const outOfScope = await act(orgAdminOther, 'disable', (await cashier()).userId);
    const foreignOperator = await act(opAdminA, 'disable', opAdminB.userId);
    expect(unknown.status).toBe(403);
    expect(strip(outOfScope)).toEqual(strip(unknown));
    expect(foreignOperator.status).toBe(403);
    expect(strip(foreignOperator)).toEqual(strip(unknown));
    expect((await act(orgAdminOther, 'enable', target.userId)).status).toBe(403);
    expect(strip(await act(orgAdminOther, 'enable', randomUUID()))).toEqual(strip(unknown));
    expect(await statusOf(opAdminB.userId)).toBe('ACTIVE');
  });

  it('réactivation : 200, audit USER_ENABLED ; déjà active : 409 ; un rôle retiré ne revient JAMAIS', async () => {
    const target = await person([
      { role: 'CASHIER', scopeType: 'EVENT', scopeId: ids.event1 },
      { role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: ids.merchant1 },
    ]);
    const revoked = await withOwner(async (db) => {
      const { rows } = await db.query<{ id: string }>(
        `UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = $2
          WHERE user_id = $1 AND role = 'MERCHANT_ADMIN' RETURNING id`,
        [target.userId, opAdminA.userId],
      );
      return rows[0]!.id;
    });
    expect(code(await act(opAdminA, 'enable', target.userId))).toBe('CONFLICT_STATE');
    expect((await act(opAdminA, 'disable', target.userId)).status).toBe(200);
    const res = await act(opAdminA, 'enable', target.userId);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ACTIVE');
    expect(res.body.role_assignments.map((r: { role: string }) => r.role)).toEqual(['CASHIER']);
    // L'OPERATOR_ADMIN ne « gère » plus CASHIER ni MERCHANT_ADMIN (lecture seule) mais peut désactiver.
    expect(res.body).toMatchObject({ managed: false, can_disable: true });
    const stored = await withOwner(async (db) => ({
      role: (await db.query('SELECT revoked_at FROM role_assignment WHERE id = $1', [revoked]))
        .rows[0],
      audit: (
        await db.query(`SELECT action FROM audit_log WHERE object_id = $1 ORDER BY occurred_at`, [
          target.userId,
        ])
      ).rows.map((r: { action: string }) => r.action),
    }));
    expect(stored.role.revoked_at).not.toBeNull();
    expect(stored.audit).toContain('USER_ENABLED');
    // La personne se réauthentifie : elle est de nouveau acceptée.
    const back = await http()
      .get(`/v1/operators/${ops.a}/users`)
      .set('Authorization', `Bearer ${target.token}`);
    expect(back.status).toBe(403);
  });

  it('réactivation sans le droit (partiel, hors descendance, soi-même) : 403, la personne reste désactivée', async () => {
    const mixed = await person([
      { role: 'CASHIER', scopeType: 'EVENT', scopeId: ids.event1 },
      { role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: ids.merchant2 },
    ]);
    expect((await act(opAdminA, 'disable', mixed.userId)).status).toBe(200);
    const res = await act(orgAdmin1, 'enable', mixed.userId);
    expect(res.status).toBe(403);
    expect(code(res)).toBe('USER_HAS_OTHER_MANAGERS');
    expect(await statusOf(mixed.userId)).toBe('DISABLED');
    expect((await act(mixed, 'enable', mixed.userId)).status).toBe(401);
  });

  it('réauthentification récente exigée (FR-017) : 401 REAUTH_REQUIRED, rien n’est écrit', async () => {
    const target = await cashier();
    const stale = await idp.accessToken(opAdminA.subject, {
      auth_time: Math.floor(Date.now() / 1000) - 3600,
    });
    const res = await act({ token: stale }, 'disable', target.userId);
    expect(res.status).toBe(401);
    expect(code(res)).toBe('REAUTH_REQUIRED');
    expect(await statusOf(target.userId)).toBe('ACTIVE');
  });

  it('rejeu de la même clé : la même réponse, un seul audit, un seul suivi du serveur d’identité', async () => {
    const target = await cashier();
    const key = randomUUID();
    const first = await act(opAdminA, 'disable', target.userId, ops.a, key);
    const again = await act(opAdminA, 'disable', target.userId, ops.a, key);
    expect(first.status).toBe(200);
    expect(again.status).toBe(200);
    expect(again.body).toEqual(first.body);
    expect(accounts.calls).toHaveLength(1);
  });

  describe('royaume des terminaux (miroir)', () => {
    const terminal = () => app.get<FakeTerminalIdentity>(TERMINAL_IDENTITY, { strict: false });
    async function mirrored() {
      const target = await cashier();
      const { subject } = await terminal().createMirror(target.userId);
      await withOwner(async (db) => {
        await db.query(`SELECT set_config('app.operator_id', $1, false)`, [ops.a]);
        await db.query('SELECT staff_mirror_upsert($1, $2, true, false)', [target.userId, subject]);
        await db.query(`SELECT set_config('app.operator_id', '', false)`);
      });
      return { target, subject };
    }

    it('désactivation puis réactivation : le compte miroir suit APRÈS la validation (ADR-365)', async () => {
      const { target, subject } = await mirrored();
      expect((await act(opAdminA, 'disable', target.userId)).status).toBe(200);
      expect(terminal().accounts.get(subject)!.enabled).toBe(false);
      expect((await act(opAdminA, 'enable', target.userId)).status).toBe(200);
      expect(terminal().accounts.get(subject)!.enabled).toBe(true);
    });

    it('royaume des terminaux en échec : 200 et la base fait foi ; sans miroir : aucun appel', async () => {
      const { target, subject } = await mirrored();
      terminal().behavior = 'UNAVAILABLE';
      try {
        expect((await act(opAdminA, 'disable', target.userId)).status).toBe(200);
      } finally {
        terminal().behavior = 'OK';
      }
      expect(await statusOf(target.userId)).toBe('DISABLED');
      expect(terminal().accounts.get(subject)!.enabled).toBe(true); // le travailleur rattrape
      const plain = await cashier();
      const before = terminal().accounts.size;
      expect((await act(opAdminA, 'disable', plain.userId)).status).toBe(200);
      expect(terminal().accounts.size).toBe(before);
    });
  });
});
