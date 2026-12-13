// Intégration (mission K, WP06) : `/staff/me/profile` et `/staff/me/profile/photo` du personnel,
// personne de la plateforme comprise, par les fonctions `staff_*` (spec.md récit 2 ; FR-001 à
// FR-004, FR-006, NFR-002, NFR-005, E4, E5). Vraie base, RLS du prestataire, coffre de test.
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
  GIF_MINIMAL,
  JPEG_MINIMAL,
  newKey,
  photoBody,
  PNG_1X1,
  verifyStaffPhone,
  VALID_PROFILE,
} from '../profile-fixtures';

describe('profil du personnel par lui-même (/staff/me/profile)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let alice: TestPerson; // personne du prestataire A
  let abdou: TestPerson; // autre personne du prestataire A
  let boubacar: TestPerson; // personne du prestataire B
  let platform: TestPerson;
  let customer: TestCustomer;

  const as = (person: TestPerson) => ({ Authorization: `Bearer ${person.token}` });
  const get = (path: string, who: TestPerson) =>
    request(app.getHttpServer()).get(`/v1${path}`).set(as(who));
  const put = (path: string, who: TestPerson, body: unknown, key: string = newKey()) =>
    request(app.getHttpServer())
      .put(`/v1${path}`)
      .set(as(who))
      .set('Idempotency-Key', key)
      .send(body as object);
  const del = (path: string, who: TestPerson) =>
    request(app.getHttpServer()).delete(`/v1${path}`).set(as(who)).set('Idempotency-Key', newKey());
  const rows = async <T>(sql: string, params: unknown[]): Promise<T[]> =>
    withOwner(async (db) => (await db.query(sql, params)).rows as T[]);

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      alice = await createProfileStaff(w.idp, db, w.ops.a);
      abdou = await createProfileStaff(w.idp, db, w.ops.a);
      boubacar = await createProfileStaff(w.idp, db, w.ops.b);
      platform = await createProfileStaff(w.idp, db, null);
      customer = await createProfileCustomer(db, w.ops.a);
    });
    app = await createTestApp({ identity: w.idp });
  });

  afterAll(async () => {
    await app.close();
  });

  it('sans profil : valeurs nulles, numéro non vérifié, incomplet', async () => {
    const res = await get('/staff/me/profile', alice);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      birth_date: null,
      sex: null,
      city: null,
      district: null,
      has_photo: false,
      complete: false,
      updated_at: null,
      phone: null,
      phone_verified: false,
    });
    expect(contractViolations('StaffUserProfile', res.body)).toEqual([]);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it(
    'PUT : profil enregistré mais incomplet tant que le numéro n est pas vérifié ; complet ' +
      'après',
    async () => {
      const res = await put('/staff/me/profile', alice, VALID_PROFILE);
      expect(res.status).toBe(204);
      expect(res.text).toBe('');
      const written = await get('/staff/me/profile', alice);
      expect(written.body).toMatchObject({
        ...VALID_PROFILE,
        complete: false,
        phone_verified: false,
      });
      expect(contractViolations('StaffUserProfile', written.body)).toEqual([]);
      const phone = await withOwner((db) => verifyStaffPhone(db, alice.userId));
      const read = await get('/staff/me/profile', alice);
      expect(read.body).toMatchObject({
        ...VALID_PROFILE,
        phone,
        phone_verified: true,
        complete: true,
      });
    },
  );

  it('E12 : last_activity_at seul ne change pas updated_at ; une modification oui', async () => {
    const stamps = async () =>
      (
        await rows<{ u: string; a: string }>(
          'SELECT updated_at::text AS u, last_activity_at::text AS a FROM staff_profile ' +
            'WHERE user_id = $1',
          [abdou.userId],
        )
      )[0] as { u: string; a: string };
    await put('/staff/me/profile', abdou, VALID_PROFILE);
    const before = await stamps();
    await rows(
      `UPDATE staff_profile SET last_activity_at = last_activity_at + interval '3 days'
        WHERE user_id = $1`,
      [abdou.userId],
    );
    const touched = await stamps();
    expect(touched.a).not.toBe(before.a);
    expect(touched.u).toBe(before.u);
    await put('/staff/me/profile', abdou, { ...VALID_PROFILE, city: 'AutreVille' });
    expect((await stamps()).u).not.toBe(before.u);
  });

  it(
    'E11 : aucune ligne d api_idempotency de ce PUT ne contient une valeur du ' + 'profil',
    async () => {
      const key = newKey();
      const profile = {
        birth_date: '1966-07-08',
        sex: 'FEMALE',
        city: 'VilleE11',
        district: 'QuartierE11',
      };
      expect((await put('/staff/me/profile', alice, profile, key)).status).toBe(204);
      const stored = await rows(
        'SELECT response_status, response_body::text AS body, response_headers::text AS headers ' +
          'FROM api_idempotency WHERE idempotency_key = $1',
        [key],
      );
      expect(stored).toHaveLength(1);
      const dump = JSON.stringify(stored);
      for (const value of ['1966-07-08', 'FEMALE', 'VilleE11', 'QuartierE11']) {
        expect(dump).not.toContain(value);
      }
      await put('/staff/me/profile', alice, VALID_PROFILE);
    },
  );

  it('rien ne bloque une personne au profil incomplet : /staff/me répond normalement', async () => {
    expect((await get('/staff/me', abdou)).status).toBe(200);
    expect((await get('/staff/me/profile', abdou)).body.complete).toBe(false);
  });

  describe('validation (rien n écrit, aucune valeur dans l erreur)', () => {
    const SECRET = 'VALEUR-SECRETE-DU-PROFIL';
    it.each([
      ['sex hors liste', { birth_date: '1990-01-01', sex: SECRET }],
      ['date mal formée', { birth_date: SECRET, sex: 'MALE' }],
      ['city vide', { birth_date: '1990-01-01', sex: 'MALE', city: '' }],
      ['champ inconnu', { birth_date: '1990-01-01', sex: 'MALE', [SECRET]: 1 }],
    ])('%s : 422 VALIDATION_FAILED', async (_name, body) => {
      const res = await put('/staff/me/profile', abdou, body);
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('VALIDATION_FAILED');
      expect(JSON.stringify(res.body)).not.toContain(SECRET);
    });

    it('date future : 422 PROFILE_BIRTH_DATE_INVALID, profil inchangé', async () => {
      const before = await get('/staff/me/profile', alice);
      const res = await put('/staff/me/profile', alice, { birth_date: '2999-01-01', sex: 'MALE' });
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('PROFILE_BIRTH_DATE_INVALID');
      expect((await get('/staff/me/profile', alice)).body).toEqual(before.body);
    });

    it('sans Idempotency-Key : refusé', async () => {
      const res = await request(app.getHttpServer())
        .put('/v1/staff/me/profile')
        .set(as(abdou))
        .send(VALID_PROFILE);
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    });
  });

  it(
    'rejeu idempotent du PUT : même réponse ; clé réutilisée avec un autre corps ' + 'refusée',
    async () => {
      const key = newKey();
      const body = { birth_date: '1985-06-07', sex: 'MALE', city: 'Kaolack' };
      const first = await put('/staff/me/profile', abdou, body, key);
      const replay = await put('/staff/me/profile', abdou, body, key);
      expect(replay.status).toBe(first.status);
      expect(replay.body).toEqual(first.body);
      expect(replay.headers['idempotency-replayed']).toBe('true');
      const reused = await put('/staff/me/profile', abdou, { ...body, city: 'Autre' }, key);
      expect(reused.status).toBe(409);
      expect(reused.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
    },
  );

  it(
    'personnes distinctes : jamais le profil d une autre (même prestataire, autre ' +
      'prestataire)',
    async () => {
      await put('/staff/me/profile', boubacar, {
        birth_date: '1970-01-01',
        sex: 'MALE',
        city: 'Ailleurs',
      });
      expect((await get('/staff/me/profile', alice)).body.city).toBe('Dakar');
      expect((await get('/staff/me/profile', abdou)).body.city).toBe('Kaolack');
      expect((await get('/staff/me/profile', boubacar)).body.city).toBe('Ailleurs');
    },
  );

  describe('personne de la plateforme', () => {
    it('lit et écrit le sien, sans prestataire (aucune politique élargie)', async () => {
      const empty = await get('/staff/me/profile', platform);
      expect(empty.status).toBe(200);
      expect(empty.body).toMatchObject({ birth_date: null, complete: false });
      const res = await put('/staff/me/profile', platform, {
        birth_date: '1975-03-04',
        sex: 'UNDISCLOSED',
        city: 'Plateforme',
      });
      expect(res.status).toBe(204);
      expect((await get('/staff/me/profile', platform)).body).toMatchObject({
        birth_date: '1975-03-04',
        city: 'Plateforme',
      });
      const stored = await rows<{ operator_id: string | null }>(
        'SELECT operator_id FROM staff_profile WHERE user_id = $1',
        [platform.userId],
      );
      expect(stored).toEqual([{ operator_id: null }]);
    });

    it('sa photo : déposée, relue, supprimée ; propriétaire sans prestataire', async () => {
      expect((await put('/staff/me/profile/photo', platform, photoBody(PNG_1X1))).status).toBe(204);
      expect((await get('/staff/me/profile/photo', platform)).body).toEqual(photoBody(PNG_1X1));
      const stored = await rows<{ operator_id: string | null }>(
        `SELECT operator_id FROM profile_photo WHERE owner_type = 'APP_USER' AND owner_id = $1`,
        [platform.userId],
      );
      expect(stored).toEqual([{ operator_id: null }]);
      expect((await get('/staff/me/profile', platform)).body.has_photo).toBe(true);
      expect((await del('/staff/me/profile/photo', platform)).status).toBe(204);
      expect((await get('/staff/me/profile/photo', platform)).status).toBe(404);
    });

    it('son profil et sa photo ne sont pas visibles d une personne d un prestataire', async () => {
      await put('/staff/me/profile/photo', platform, photoBody(PNG_1X1));
      // `boubacar` n'a aucune photo : il ne lit jamais celle de la plateforme.
      expect((await get('/staff/me/profile/photo', boubacar)).status).toBe(404);
      expect((await get('/staff/me/profile', boubacar)).body.city).not.toBe('Plateforme');
    });
  });

  describe('photo', () => {
    it('sans photo : GET 404, DELETE 204', async () => {
      expect((await get('/staff/me/profile/photo', boubacar)).status).toBe(404);
      expect((await del('/staff/me/profile/photo', boubacar)).status).toBe(204);
    });

    it(
      'PNG déposé : 204, relu en JSON, chiffré en base, has_photo vrai, ligne de profil ' +
        'posée (E10)',
      async () => {
        expect((await put('/staff/me/profile/photo', alice, photoBody(PNG_1X1))).status).toBe(204);
        const read = await get('/staff/me/profile/photo', alice);
        expect(read.body).toEqual(photoBody(PNG_1X1));
        expect(contractViolations('ProfilePhoto', read.body)).toEqual([]);
        const stored = await rows<{ ciphertext: Buffer; operator_id: string }>(
          `SELECT ciphertext, operator_id FROM profile_photo
          WHERE owner_type = 'APP_USER' AND owner_id = $1`,
          [alice.userId],
        );
        expect(stored).toHaveLength(1);
        expect(stored[0]!.operator_id).toBe(w.ops.a);
        expect(stored[0]!.ciphertext.includes(PNG_1X1)).toBe(false);
        expect((await get('/staff/me/profile', alice)).body.has_photo).toBe(true);
      },
    );

    it('JPEG remplace le PNG ; rejeu de la même clé : même réponse', async () => {
      const key = newKey();
      const body = photoBody(JPEG_MINIMAL, 'image/jpeg');
      expect((await put('/staff/me/profile/photo', alice, body, key)).status).toBe(204);
      const replay = await put('/staff/me/profile/photo', alice, body, key);
      expect(replay.status).toBe(204);
      expect(replay.headers['idempotency-replayed']).toBe('true');
      expect((await get('/staff/me/profile/photo', alice)).body).toEqual(body);
    });

    it('la photo d une personne n est jamais servie à une autre', async () => {
      expect((await get('/staff/me/profile/photo', abdou)).status).toBe(404);
      expect((await get('/staff/me/profile/photo', boubacar)).status).toBe(404);
    });

    it.each([
      ['GIF', photoBody(GIF_MINIMAL, 'image/png')],
      ['media_type menteur', photoBody(PNG_1X1, 'image/jpeg')],
      ['base64 invalide', { media_type: 'image/png', data_base64: '***' }],
    ])('%s : 422 PROFILE_PHOTO_INVALID, photo précédente intacte', async (_name, body) => {
      const before = await get('/staff/me/profile/photo', alice);
      const res = await put('/staff/me/profile/photo', alice, body);
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('PROFILE_PHOTO_INVALID');
      expect((await get('/staff/me/profile/photo', alice)).body).toEqual(before.body);
    });

    it('plus de 2 Mio décodés : 422 ; corps de plus de 3 Mio : 413 PAYLOAD_TOO_LARGE', async () => {
      const big = Buffer.concat([PNG_1X1, Buffer.alloc(2_097_152 - PNG_1X1.length + 1)]);
      const heavy = await put('/staff/me/profile/photo', alice, photoBody(big));
      expect(heavy.status).toBe(422);
      expect(heavy.body.code).toBe('PROFILE_PHOTO_INVALID');
      const huge = await put('/staff/me/profile/photo', alice, {
        media_type: 'image/png',
        data_base64: 'A'.repeat(3 * 1_048_576 + 1),
      });
      expect(huge.status).toBe(413);
      expect(huge.body.code).toBe('PAYLOAD_TOO_LARGE');
    });

    it('suppression : 204, puis lecture 404 ; nouvelle suppression 204', async () => {
      expect((await del('/staff/me/profile/photo', alice)).status).toBe(204);
      expect((await get('/staff/me/profile/photo', alice)).status).toBe(404);
      expect((await get('/staff/me/profile', alice)).body.has_photo).toBe(false);
      expect((await del('/staff/me/profile/photo', alice)).status).toBe(204);
    });
  });

  describe('personne désactivée', () => {
    it('aucune lecture ni écriture du profil', async () => {
      const gone = await withOwner(async (db) => {
        const person = await createProfileStaff(w.idp, db, w.ops.a);
        await db.query(
          `UPDATE app_user SET status = 'DISABLED', disabled_at = now() WHERE id = $1`,
          [person.userId],
        );
        return person;
      });
      for (const res of [
        await get('/staff/me/profile', gone),
        await put('/staff/me/profile', gone, VALID_PROFILE),
        await put('/staff/me/profile/photo', gone, photoBody(PNG_1X1)),
      ]) {
        expect(res.status).toBeGreaterThanOrEqual(400);
        expect(res.status).toBeLessThan(500);
      }
      expect(
        await rows('SELECT 1 FROM staff_profile WHERE user_id = $1', [gone.userId]),
      ).toHaveLength(0);
    });
  });

  describe('jetons croisés', () => {
    it.each([
      ['GET', '/v1/staff/me/profile'],
      ['PUT', '/v1/staff/me/profile'],
      ['GET', '/v1/staff/me/profile/photo'],
      ['PUT', '/v1/staff/me/profile/photo'],
      ['DELETE', '/v1/staff/me/profile/photo'],
    ])('jeton du festivalier refusé sur %s %s', async (method, path) => {
      const res = await request(app.getHttpServer())
        [method.toLowerCase() as 'get'](path)
        .set(customer.headers)
        .set('Idempotency-Key', newKey())
        .send(method === 'PUT' ? VALID_PROFILE : undefined);
      expect([401, 403]).toContain(res.status);
    });

    it('jeton du personnel refusé sur /me/profile ; sans jeton 401', async () => {
      expect((await get('/me/profile', alice)).status).toBeGreaterThanOrEqual(401);
      expect((await request(app.getHttpServer()).get('/v1/staff/me/profile')).status).toBe(401);
    });
  });
});
