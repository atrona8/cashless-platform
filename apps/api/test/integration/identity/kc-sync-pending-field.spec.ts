// Intégration : champ en lecture seule `StaffUser.kc_sync_pending` (mission AU, WP18, FR-024, ADR-381, A16).
// La valeur est celle de la base pour toute personne que l'appelant lit déjà ; `false` pour une personne
// désactivée ; hors portée, `404` identique à l'inexistant ; aucune autre colonne de `app_user` n'est rendue.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { StaffMirrorReconcileWorker } from '../../../src/identity/staff-mirror/staff-mirror-reconcile.worker';
import {
  FakeIdentityAccounts,
  IDENTITY_ACCOUNTS,
} from '../../../src/identity/staff-accounts/identity-accounts';
import { MaintenanceProcessModule } from '../../../src/processes/maintenance.module';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { FakeIdp, type TestPerson } from '../../support/fake-idp';
import { createOperators, type Operators } from '../transverse/fixtures';

/** Faux du serveur d'identité : seul l'état « indisponible » échoue (les personnes du test n'y ont pas de compte). */
class FlakyAccounts extends FakeIdentityAccounts {
  override setEnabled(): Promise<void> {
    return this.behavior === 'UNAVAILABLE'
      ? Promise.reject(new Error('serveur d’identité indisponible'))
      : Promise.resolve();
  }
}

describe('StaffUser.kc_sync_pending (A16, ADR-381)', () => {
  let idp: FakeIdp;
  let app: INestApplication;
  let ops: Operators;
  const accounts = new FlakyAccounts();
  let adminA: TestPerson;
  let adminB: TestPerson;

  beforeAll(async () => {
    idp = await FakeIdp.create();
    ops = await createOperators();
    await withOwner(async (db) => {
      adminA = await idp.createPerson(db, {
        operatorId: ops.a,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: ops.a }],
      });
      adminB = await idp.createPerson(db, {
        operatorId: ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: ops.b }],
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
  });

  const http = () => request(app.getHttpServer());
  const colleague = () =>
    withOwner((db) =>
      idp.createPerson(db, {
        operatorId: ops.a,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: ops.a }],
      }),
    );
  const toggle = (verb: 'disable' | 'enable', userId: string) =>
    http()
      .post(`/v1/operators/${ops.a}/users/${userId}/${verb}`)
      .set('Authorization', `Bearer ${adminA.token}`)
      .set('Idempotency-Key', randomUUID())
      .set('X-Request-Id', randomUUID());
  const detail = (who: TestPerson, operatorId: string, userId: string) =>
    http()
      .get(`/v1/operators/${operatorId}/users/${userId}`)
      .set('Authorization', `Bearer ${who.token}`);
  const listed = async (userId: string) => {
    let cursor: string | null = null;
    do {
      const res: request.Response = await http()
        .get(`/v1/operators/${ops.a}/users`)
        .query(cursor === null ? { limit: 200 } : { limit: 200, cursor })
        .set('Authorization', `Bearer ${adminA.token}`);
      expect(res.status).toBe(200);
      const page = res.body as { data: Array<{ user_id: string }>; next_cursor: string | null };
      const found = page.data.find((u) => u.user_id === userId);
      if (found) return found;
      cursor = page.next_cursor;
    } while (cursor !== null);
    return undefined;
  };

  it('false pour une personne sans marque, dans la fiche et dans la liste', async () => {
    const target = await colleague();
    const res = await detail(adminA, ops.a, target.userId);
    expect(res.status).toBe(200);
    expect(res.body.kc_sync_pending).toBe(false);
    expect(await listed(target.userId)).toMatchObject({ kc_sync_pending: false });
  });

  it('réactivation dont l’appel Keycloak échoue : true ; après le travailleur : false', async () => {
    const target = await colleague();
    expect((await toggle('disable', target.userId)).status).toBe(200);
    // Désactivée : jamais de marque (garde de 0134).
    expect((await detail(adminA, ops.a, target.userId)).body.kc_sync_pending).toBe(false);
    accounts.behavior = 'UNAVAILABLE';
    expect((await toggle('enable', target.userId)).status).toBe(200);
    expect((await detail(adminA, ops.a, target.userId)).body.kc_sync_pending).toBe(true);
    expect(await listed(target.userId)).toMatchObject({ kc_sync_pending: true });

    accounts.behavior = 'OK';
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
    expect((await detail(adminA, ops.a, target.userId)).body.kc_sync_pending).toBe(false);
  });

  it('une marque posée puis la personne désactivée : la fiche rend false', async () => {
    const target = await colleague();
    expect((await toggle('disable', target.userId)).status).toBe(200);
    accounts.behavior = 'UNAVAILABLE';
    expect((await toggle('enable', target.userId)).status).toBe(200);
    expect((await detail(adminA, ops.a, target.userId)).body.kc_sync_pending).toBe(true);
    expect((await toggle('disable', target.userId)).status).toBe(200);
    expect((await detail(adminA, ops.a, target.userId)).body.kc_sync_pending).toBe(false);
  });

  it('hors portée : 404 identique à l’inexistant, sans la marque', async () => {
    const strip = (res: request.Response) => ({ ...res.body, instance: 0 }) as object;
    const foreign = await detail(adminA, ops.a, adminB.userId);
    const unknown = await detail(adminA, ops.a, randomUUID());
    expect(foreign.status).toBe(404);
    expect(unknown.status).toBe(404);
    expect(strip(foreign)).toEqual(strip(unknown));
    expect(JSON.stringify(foreign.body)).not.toContain('kc_sync_pending');
  });

  it('ne rend rien d’autre de app_user que le champ convenu', async () => {
    const target = await colleague();
    const res = await detail(adminA, ops.a, target.userId);
    expect(Object.keys(res.body).sort()).toEqual(
      [
        'can_disable',
        'created_at',
        'disabled_at',
        'display_name',
        'email',
        'issuer',
        'kc_sync_pending',
        'managed',
        'operator_id',
        'phone',
        'recent_audit',
        'role_assignments',
        'status',
        'subject',
        'user_id',
      ].sort(),
    );
  });
});
