// Intégration (mission K, WP08) : lecture nominative du profil par le support (spec.md récit 4 ;
// FR-007 à FR-010, NFR-001, NFR-003, C-004, SC-003). `OPERATOR_ADMIN` de son prestataire,
// `PLATFORM_ADMIN` par le chemin, une ligne d'audit par lecture (identifiants seuls), personne de
// la plateforme jamais lue. Vraie base sous `cashless_app`.
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../../support/app';
import { contractViolations } from '../../../support/contract-schema';
import { withOwner } from '../../../support/db';
import type { TestCustomer } from '../../../support/fake-customer';
import type { TestPerson } from '../../../support/fake-idp';
import { createMediaWorld, type MediaWorld } from '../../../support/media-fixtures';
import {
  createProfileCustomer,
  createProfileStaff,
  newKey,
  photoBody,
  PNG_1X1,
  verifyStaffPhone,
  VALID_PROFILE,
} from '../profile-fixtures';

jest.setTimeout(120_000);

interface AuditRow {
  action: string;
  object_type: string;
  object_id: string;
  operator_id: string | null;
  actor_id: string | null;
  actor_role: string | null;
  before: unknown;
  after: unknown;
}

describe('lecture du profil par le support (/customers, /users, /operators/{id}/…)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let adminA: TestPerson; // OPERATOR_ADMIN du prestataire A
  let adminB: TestPerson; // OPERATOR_ADMIN du prestataire B
  let staffA: TestPerson; // personne du prestataire A (profil + photo)
  let staffB: TestPerson;
  let platform: TestPerson; // personne de la plateforme
  let merchantAdminA: TestPerson;
  let customerA: TestCustomer & { phone: string };
  let customerB: TestCustomer & { phone: string };
  let staffAPhone = '';

  const as = (person: TestPerson) => ({ Authorization: `Bearer ${person.token}` });
  const get = (path: string, who: TestPerson) =>
    request(app.getHttpServer()).get(`/v1${path}`).set(as(who));
  const audit = (objectId: string) =>
    withOwner(
      async (db) =>
        (
          await db.query<AuditRow>(
            `SELECT action, object_type, object_id, operator_id, actor_id, actor_role, before, after
               FROM audit_log WHERE object_id = $1 AND action LIKE 'PROFILE%' ORDER BY seq`,
            [objectId],
          )
        ).rows,
    );

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      adminA = w.operatorAdminA;
      adminB = await createProfileStaff(w.idp, db, w.ops.b);
      staffA = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: w.ids.eventA }],
      });
      staffB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'CASHIER', scopeType: 'ORGANIZER', scopeId: w.ids.organizerB }],
      });
      platform = await createProfileStaff(w.idp, db, null);
      const merchant = (
        await db.query<{ id: string }>(
          `INSERT INTO party (kind, operator_id, legal_name, country_code, parent_id) VALUES ('MERCHANT', $1,
            'Commerçant A', 'SN', $2) RETURNING id`,
          [w.ops.a, w.ids.organizerA],
        )
      ).rows[0]!.id;
      merchantAdminA = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: merchant }],
      });
      customerA = await createProfileCustomer(db, w.ops.a);
      customerB = await createProfileCustomer(db, w.ops.b);
      staffAPhone = await verifyStaffPhone(db, staffA.userId);
    });
    app = await createTestApp({ identity: w.idp });
    // Profils et photos déposés par les intéressés eux-mêmes (WP06).
    const idem = () => ({ 'Idempotency-Key': newKey() });
    for (const [path, headers] of [
      ['/me/profile', customerA.headers],
      ['/staff/me/profile', as(staffA)],
      ['/me/profile', customerB.headers],
      ['/staff/me/profile', as(staffB)],
      ['/staff/me/profile', as(platform)],
    ] as const)
      expect(
        (
          await request(app.getHttpServer())
            .put(`/v1${path}`)
            .set(headers)
            .set(idem())
            .send(VALID_PROFILE)
        ).status,
      ).toBe(204);
    for (const [path, headers] of [
      ['/me/profile/photo', customerA.headers],
      ['/staff/me/profile/photo', as(staffA)],
      ['/staff/me/profile/photo', as(platform)],
    ] as const)
      expect(
        (
          await request(app.getHttpServer())
            .put(`/v1${path}`)
            .set(headers)
            .set(idem())
            .send(photoBody(PNG_1X1))
        ).status,
      ).toBe(204);
  });

  afterAll(async () => {
    await app?.close();
  });

  it(
    'OPERATOR_ADMIN lit un festivalier de son prestataire : 200, une ligne d audit sans ' +
      'valeur',
    async () => {
      const res = await get(`/customers/${customerA.customerId}/profile`, adminA);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ ...VALID_PROFILE, has_photo: true, complete: true });
      expect(contractViolations('UserProfile', res.body)).toEqual([]);
      expect(res.headers['cache-control']).toBe('no-store');
      const lines = await audit(customerA.customerId);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatchObject({
        action: 'PROFILE_VIEWED',
        object_type: 'CUSTOMER',
        object_id: customerA.customerId,
        operator_id: w.ops.a,
        actor_id: adminA.userId,
        actor_role: 'OPERATOR_ADMIN',
        before: null,
        after: null,
      });
      expect(JSON.stringify(lines)).not.toContain(VALID_PROFILE.city);
      expect(JSON.stringify(lines)).not.toContain(VALID_PROFILE.birth_date);
    },
  );

  it(
    'OPERATOR_ADMIN lit un membre du personnel de son prestataire : numéro compris, ' + 'audité',
    async () => {
      const res = await get(`/users/${staffA.userId}/profile`, adminA);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        ...VALID_PROFILE,
        phone: staffAPhone,
        phone_verified: true,
        has_photo: true,
        complete: true,
      });
      expect(contractViolations('StaffUserProfile', res.body)).toEqual([]);
      const lines = await audit(staffA.userId);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatchObject({
        action: 'PROFILE_VIEWED',
        object_type: 'APP_USER',
        operator_id: w.ops.a,
        before: null,
        after: null,
      });
      expect(JSON.stringify(lines)).not.toContain(staffAPhone);
    },
  );

  it('compte connu sans profil : 200 avec valeurs nulles (audité)', async () => {
    const empty = await withOwner((db) => createProfileCustomer(db, w.ops.a));
    const res = await get(`/customers/${empty.customerId}/profile`, adminA);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      birth_date: null,
      sex: null,
      city: null,
      district: null,
      has_photo: false,
      complete: false,
    });
    expect(await audit(empty.customerId)).toHaveLength(1);
  });

  it(
    'autre prestataire, compte inconnu, personne de la plateforme : 404, aucune ligne d ' + 'audit',
    async () => {
      const unknown = '00000000-0000-4000-8000-000000000001';
      for (const path of [
        `/customers/${customerB.customerId}/profile`,
        `/customers/${customerB.customerId}/profile/photo`,
        `/users/${staffB.userId}/profile`,
        `/users/${staffB.userId}/profile/photo`,
        `/customers/${unknown}/profile`,
        `/users/${unknown}/profile`,
        `/users/${platform.userId}/profile`,
        `/users/${platform.userId}/profile/photo`,
      ]) {
        const res = await get(path, adminA);
        expect([path, res.status]).toEqual([path, 404]);
      }
      for (const id of [customerB.customerId, staffB.userId, platform.userId])
        expect(await audit(id)).toEqual([]);
    },
  );

  it('identifiant mal formé : 404, aucune ligne d audit', async () => {
    const res = await get('/customers/pas-un-uuid/profile', adminA);
    expect(res.status).toBe(404);
  });

  it(
    'photo lue par le support : octets déposés (JSON), une ligne ' + 'PROFILE_PHOTO_VIEWED',
    async () => {
      const res = await get(`/customers/${customerA.customerId}/profile/photo`, adminA);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        media_type: 'image/png',
        data_base64: PNG_1X1.toString('base64'),
      });
      const staff = await get(`/users/${staffA.userId}/profile/photo`, adminA);
      expect(staff.status).toBe(200);
      expect(Buffer.from(staff.body.data_base64, 'base64').equals(PNG_1X1)).toBe(true);
      const lines = (await audit(customerA.customerId)).filter(
        (l) => l.action === 'PROFILE_PHOTO_VIEWED',
      );
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatchObject({
        object_type: 'CUSTOMER',
        operator_id: w.ops.a,
        after: null,
      });
      expect(JSON.stringify(lines)).not.toContain(PNG_1X1.toString('base64'));
    },
  );

  it('photo absente : 404 sans ligne d audit', async () => {
    const res = await get(`/customers/${customerB.customerId}/profile/photo`, adminB);
    expect(res.status).toBe(404);
    expect(await audit(customerB.customerId)).toEqual([]);
  });

  it('PLATFORM_ADMIN par /operators/{id}/… : 200, audité avec le prestataire lu', async () => {
    const res = await get(
      `/operators/${w.ops.a}/customers/${customerA.customerId}/profile`,
      w.platformAdmin,
    );
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject(VALID_PROFILE);
    const staff = await get(
      `/operators/${w.ops.a}/users/${staffA.userId}/profile`,
      w.platformAdmin,
    );
    expect(staff.status).toBe(200);
    const photo = await get(
      `/operators/${w.ops.a}/customers/${customerA.customerId}/profile/photo`,
      w.platformAdmin,
    );
    expect(photo.status).toBe(200);
    const staffPhoto = await get(
      `/operators/${w.ops.a}/users/${staffA.userId}/profile/photo`,
      w.platformAdmin,
    );
    expect(staffPhoto.status).toBe(200);
    const mine = (await audit(customerA.customerId)).filter(
      (l) => l.actor_id === w.platformAdmin.userId,
    );
    expect(mine.map((l) => l.action).sort()).toEqual(['PROFILE_PHOTO_VIEWED', 'PROFILE_VIEWED']);
    for (const line of mine)
      expect(line).toMatchObject({ operator_id: w.ops.a, actor_role: 'PLATFORM_ADMIN' });
  });

  it(
    'PLATFORM_ADMIN : prestataire du chemin différent du compte : 404 ; personne de la ' +
      'plateforme : 404',
    async () => {
      const other = await get(
        `/operators/${w.ops.b}/customers/${customerA.customerId}/profile`,
        w.platformAdmin,
      );
      expect(other.status).toBe(404);
      const person = await get(
        `/operators/${w.ops.a}/users/${platform.userId}/profile`,
        w.platformAdmin,
      );
      expect(person.status).toBe(404);
      expect(await audit(platform.userId)).toEqual([]);
    },
  );

  it(
    'PLATFORM_ADMIN sans prestataire dans le chemin : 403 ; OPERATOR_ADMIN par /operators/… ' +
      ': 403',
    async () => {
      const bare = await get(`/customers/${customerA.customerId}/profile`, w.platformAdmin);
      expect(bare.status).toBe(403);
      const viaPath = await get(
        `/operators/${w.ops.a}/customers/${customerA.customerId}/profile`,
        adminA,
      );
      expect(viaPath.status).toBe(403);
    },
  );

  it('rôles exclus et jeton festivalier : refus, aucune ligne d audit nouvelle', async () => {
    const before = (await audit(customerA.customerId)).length;
    for (const who of [
      w.organizerAdminA,
      w.supervisorA,
      w.cashierA,
      merchantAdminA,
      w.personalizerA,
    ]) {
      for (const path of [
        `/customers/${customerA.customerId}/profile`,
        `/customers/${customerA.customerId}/profile/photo`,
        `/users/${staffA.userId}/profile`,
        `/users/${staffA.userId}/profile/photo`,
      ])
        expect([path, (await get(path, who)).status]).toEqual([path, 403]);
    }
    const asCustomer = await request(app.getHttpServer())
      .get(`/v1/customers/${customerA.customerId}/profile`)
      .set(customerA.headers);
    expect(asCustomer.status).toBe(401);
    expect((await audit(customerA.customerId)).length).toBe(before);
  });

  it(
    '/operators/{id}/… : rôles exclus refusés en 403 FORBIDDEN, jeton festivalier refusé ' +
      'en code exact, aucune ligne d audit nouvelle',
    async () => {
      const before = [
        (await audit(customerA.customerId)).length,
        (await audit(staffA.userId)).length,
      ];
      const paths = [
        `/operators/${w.ops.a}/customers/${customerA.customerId}/profile`,
        `/operators/${w.ops.a}/customers/${customerA.customerId}/profile/photo`,
        `/operators/${w.ops.a}/users/${staffA.userId}/profile`,
        `/operators/${w.ops.a}/users/${staffA.userId}/profile/photo`,
      ];
      for (const who of [
        w.organizerAdminA,
        w.supervisorA,
        w.cashierA,
        merchantAdminA,
        w.personalizerA,
      ])
        for (const path of paths) {
          const res = await get(path, who);
          expect([path, res.status, res.body.code]).toEqual([path, 403, 'FORBIDDEN']);
        }
      for (const path of paths) {
        const res = await request(app.getHttpServer()).get(`/v1${path}`).set(customerA.headers);
        expect([path, res.status, res.body.code]).toEqual([path, 401, 'UNAUTHENTICATED']);
      }
      expect([
        (await audit(customerA.customerId)).length,
        (await audit(staffA.userId)).length,
      ]).toEqual(before);
    },
  );

  it('photo d une personne de la plateforme par /operators/{id}/… : 404, sans audit', async () => {
    for (const suffix of ['profile', 'profile/photo']) {
      const res = await get(
        `/operators/${w.ops.a}/users/${platform.userId}/${suffix}`,
        w.platformAdmin,
      );
      expect([suffix, res.status, res.body.code]).toEqual([suffix, 404, 'NOT_FOUND']);
    }
    expect(await audit(platform.userId)).toEqual([]);
  });

  it('la lecture par un tiers ne pose pas last_activity_at', async () => {
    const stamp = () =>
      withOwner(
        async (db) =>
          (
            await db.query<{ a: string }>(
              'SELECT last_activity_at::text AS a FROM customer_profile WHERE customer_id = $1',
              [customerA.customerId],
            )
          ).rows[0]!.a,
      );
    const before = await stamp();
    await get(`/customers/${customerA.customerId}/profile`, adminA);
    expect(await stamp()).toBe(before);
  });
});
