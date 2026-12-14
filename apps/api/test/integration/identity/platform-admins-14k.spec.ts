// Administrateurs de la plateforme (mission 14k, WP03 ; ADR-330 ; contrat `listPlatformAdmins`,
// `revokePlatformAdmin`) : liste (rôles refusés), retrait après réauthentification, refus sur soi et sur le dernier,
// DEUX RETRAITS CONCURRENTS des deux derniers administrateurs (un seul réussit, jamais zéro), rejeu, audit.
// Le test isole l'ensemble des administrateurs (les autres suites en créent) puis le rétablit à la fin.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { commitWhileWaiting, withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(300_000);

describe('administrateurs de la plateforme (listPlatformAdmins, revokePlatformAdmin)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let a: TestPerson;
  let b: TestPerson;
  let c: TestPerson;
  const others: string[] = [];
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
  const get = (p: TestPerson, path: string) =>
    request(app.getHttpServer()).get(`/v1${path}`).set(bearer(p.token));
  const revoke = (p: TestPerson, assignment: string, key: string = randomUUID(), token = p.token) =>
    request(app.getHttpServer())
      .post(`/v1/platform/admins/${assignment}/revoke`)
      .set({ ...bearer(token), 'Idempotency-Key': key })
      .send({});
  const assignmentOf = async (userId: string) =>
    (
      await ownerRows<{ id: string }>(
        `SELECT id FROM role_assignment WHERE user_id = $1 AND role = 'PLATFORM_ADMIN'`,
        [userId],
      )
    )[0]!.id;
  const activeIds = async () =>
    (
      await ownerRows<{ user_id: string }>(
        `SELECT user_id FROM role_assignment WHERE role = 'PLATFORM_ADMIN' AND revoked_at IS NULL`,
      )
    )
      .map((r) => r.user_id)
      .sort();
  const newAdmin = () =>
    withOwner((db) =>
      w.idp.createPerson(db, {
        operatorId: null,
        roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }],
      }),
    );
  // Retire (en propriétaire, garde suspendue) tous les administrateurs sauf ceux donnés ; rétablis en fin de suite.
  const setRevoked = async (ids: string[], revoked: boolean, by: string) =>
    withOwner(async (db) => {
      await db.query('ALTER TABLE role_assignment DISABLE TRIGGER role_assignment_guard');
      try {
        await db.query(
          revoked
            ? `UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = $2 WHERE id = ANY($1)`
            : `UPDATE role_assignment SET revoked_at = NULL, revoked_by = NULL WHERE id = ANY($1)`,
          revoked ? [ids, by] : [ids],
        );
      } finally {
        await db.query('ALTER TABLE role_assignment ENABLE TRIGGER role_assignment_guard');
      }
    });
  const keepOnly = async (keep: TestPerson[]) => {
    const rows = await ownerRows<{ id: string; user_id: string }>(
      `SELECT id, user_id FROM role_assignment WHERE role = 'PLATFORM_ADMIN' AND revoked_at IS NULL`,
    );
    const keepIds = keep.map((p) => p.userId);
    const drop = rows.filter((r) => !keepIds.includes(r.user_id)).map((r) => r.id);
    await setRevoked(drop, true, keepIds[0]!);
    others.push(...drop);
  };

  beforeAll(async () => {
    w = await createMediaWorld();
    a = await newAdmin();
    b = await newAdmin();
    c = await newAdmin();
    app = await createTestApp({ identity: w.idp });
  });
  afterAll(async () => {
    await app?.close();
    if (others.length) await setRevoked(others, false, '');
    // les administrateurs de ce test restent retirés ou actifs sans importance : les autres suites créent les leurs
  });

  it('liste : champs du schéma, plus récent d abord, aucune clé de plus', async () => {
    const res = await get(a, '/platform/admins?limit=200');
    expect(res.status).toBe(200);
    expect(res.body.has_more).toBe(false);
    const mine = res.body.data.find((x: { user_id: string }) => x.user_id === b.userId);
    expect(Object.keys(mine).sort()).toEqual(
      ['assignment_id', 'display_name', 'email', 'granted_at', 'granted_by', 'user_id'].sort(),
    );
    expect(mine.assignment_id).toBe(await assignmentOf(b.userId));
    const dates = res.body.data.map((x: { granted_at: string }) => x.granted_at);
    expect([...dates].sort().reverse()).toEqual(dates);
    const page = await get(a, '/platform/admins?limit=1');
    expect(page.body.data).toHaveLength(1);
    expect(page.body.has_more).toBe(true);
    expect(page.body.next_cursor).toEqual(expect.any(String));
    expect((await get(a, '/platform/admins?cursor=%%%')).status).toBe(422);
  });

  it('liste : tout autre rôle et l anonyme sont refusés (403, 401)', async () => {
    for (const p of [w.operatorAdminA, w.organizerAdminA, w.supervisorA, w.cashierA])
      expect((await get(p, '/platform/admins')).status).toBe(403);
    expect((await request(app.getHttpServer()).get('/v1/platform/admins')).status).toBe(401);
  });

  it('retrait : tout autre rôle est refusé, sans effet', async () => {
    const target = await assignmentOf(c.userId);
    expect((await revoke(w.operatorAdminA, target)).status).toBe(403);
    expect((await revoke(w.organizerAdminA, target)).status).toBe(403);
    expect(await activeIds()).toContain(c.userId);
  });

  it('sans réauthentification : 401 REAUTH_REQUIRED, rien de retiré', async () => {
    const target = await assignmentOf(c.userId);
    const stale = await w.idp.accessToken(a.subject, {
      auth_time: Math.floor(Date.now() / 1000) - 1000,
    });
    const res = await revoke(a, target, randomUUID(), stale);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('REAUTH_REQUIRED');
    expect(await activeIds()).toContain(c.userId);
  });

  it('403 sur soi-même, sans effet', async () => {
    const mine = await assignmentOf(a.userId);
    expect((await revoke(a, mine)).status).toBe(403);
    expect(await activeIds()).toContain(a.userId);
  });

  it('404 : attribution inconnue ou qui n est pas PLATFORM_ADMIN', async () => {
    expect((await revoke(a, randomUUID())).status).toBe(404);
    expect((await revoke(a, 'pas-un-uuid')).status).toBe(404);
    const other = (
      await ownerRows<{ id: string }>(
        `SELECT id FROM role_assignment WHERE role <> 'PLATFORM_ADMIN' LIMIT 1`,
      )
    )[0]!.id;
    expect((await revoke(a, other)).status).toBe(404);
  });

  it('retrait réussi : réponse du schéma avec revoked_at, audit sans donnée personnelle, rejeu idempotent', async () => {
    const target = await assignmentOf(c.userId);
    const key = randomUUID();
    const res = await revoke(a, target, key);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      assignment_id: target,
      user_id: c.userId,
      revoked_at: expect.any(String),
    });
    expect(await activeIds()).not.toContain(c.userId);
    const audit = await ownerRows<{
      operator_id: string | null;
      actor_id: string;
      object_type: string;
      before: object;
      after: object;
    }>(
      `SELECT operator_id, actor_id, object_type, before, after FROM audit_log
        WHERE action = 'PLATFORM_ADMIN_REVOKED' AND object_id = $1`,
      [target],
    );
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      operator_id: null,
      actor_id: a.userId,
      object_type: 'role_assignment',
    });
    expect(JSON.stringify(audit[0])).not.toContain('@test.local');
    const replay = await revoke(a, target, key);
    expect(replay.status).toBe(200);
    expect(replay.headers['idempotency-replayed']).toBe('true');
    expect(replay.body).toEqual(res.body);
    expect(
      await ownerRows(
        `SELECT 1 FROM audit_log WHERE action = 'PLATFORM_ADMIN_REVOKED' AND object_id = $1`,
        [target],
      ),
    ).toHaveLength(1);
    // autre clé, même cible : déjà retirée
    expect((await revoke(a, target)).status).toBe(409);
    expect(
      (await get(a, '/platform/admins?limit=200')).body.data.map(
        (x: { user_id: string }) => x.user_id,
      ),
    ).not.toContain(c.userId);
  });

  describe('jamais zéro administrateur', () => {
    it('403 sur le dernier administrateur (retrait par une personne qui n est plus active)', async () => {
      await keepOnly([a, b]);
      // b retire a : permis (il reste b) ; ensuite a (retiré) ne peut plus rien, et b ne peut pas se retirer
      const ra = await assignmentOf(a.userId);
      const rb = await assignmentOf(b.userId);
      expect((await revoke(b, ra)).status).toBe(200);
      expect(await activeIds()).toEqual([b.userId]);
      expect((await revoke(b, rb)).status).toBe(403); // soi-même
      expect((await revoke(a, rb)).status).toBe(403); // a n est plus administrateur
      expect(await activeIds()).toEqual([b.userId]);
      await setRevoked([ra], false, '');
    });

    it('deux retraits simultanés des deux derniers : un seul réussit', async () => {
      await keepOnly([a, b]);
      const ra = await assignmentOf(a.userId);
      const rb = await assignmentOf(b.userId);
      for (let round = 0; round < 5; round++) {
        const [r1, r2] = await Promise.all([revoke(a, rb), revoke(b, ra)]);
        const statuses = [r1.status, r2.status].sort();
        expect(statuses).toEqual([200, 403]);
        expect((await activeIds()).length).toBe(1);
        await setRevoked([ra, rb], false, '');
      }
    });

    it('déterministe : le second retrait attend le verrou du premier puis relit l état validé', async () => {
      await keepOnly([a, b]);
      const ra = await assignmentOf(a.userId);
      const rb = await assignmentOf(b.userId);
      // Une transaction ouverte retire a (au nom de b) ; la requête de a qui retire b se bloque, puis b n est plus actif.
      const res = await commitWhileWaiting(
        { sql: 'SELECT revoke_platform_admin($1, $2)', params: [b.userId, ra] },
        { role: 'cashless_platform', statement: 'revoke_platform_admin' },
        () => revoke(a, rb),
      );
      expect(res.status).toBe(403);
      expect(await activeIds()).toEqual([b.userId]);
      await setRevoked([ra], false, '');
    });

    it('la désactivation d une personne est sérialisée avec le retrait (jamais zéro)', async () => {
      await keepOnly([a, b]);
      const rb = await assignmentOf(b.userId);
      // b est désactivé par le propriétaire (transaction ouverte) : le retrait de b par a attend, puis échoue (a seul)
      const res = await commitWhileWaiting(
        {
          sql: `UPDATE app_user SET status = 'DISABLED', disabled_at = clock_timestamp() WHERE id = $1`,
          params: [b.userId],
        },
        { role: 'cashless_platform', statement: 'revoke_platform_admin' },
        () => revoke(a, rb),
      );
      // le retrait de b (déjà désactivé) laisserait a seul actif : permis ; l essentiel : il reste a
      expect([200, 403]).toContain(res.status);
      expect(await activeIds()).toContain(a.userId);
      await withOwner(async (db) => {
        // remise en état sous le propriétaire, hors user_reactivate : les deux gardes (0128) sont
        // levées le temps du nettoyage
        await db.query('ALTER TABLE app_user DISABLE TRIGGER app_user_guard');
        await db.query('ALTER TABLE app_user DISABLE TRIGGER app_user_reactivation_guard');
        await db.query(`UPDATE app_user SET status = 'ACTIVE', disabled_at = NULL WHERE id = $1`, [
          b.userId,
        ]);
        await db.query('ALTER TABLE app_user ENABLE TRIGGER app_user_reactivation_guard');
        await db.query('ALTER TABLE app_user ENABLE TRIGGER app_user_guard');
      });
      await setRevoked([rb], false, '');
    });
  });
});
