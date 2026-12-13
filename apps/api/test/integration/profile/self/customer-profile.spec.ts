// Intégration (mission K, WP06) : `/me/profile` et `/me/profile/photo` du festivalier (spec.md
// récit 1 ; FR-001, FR-002, FR-003, FR-006, NFR-002, NFR-005, SC-001, SC-002). Vraie base, RLS du
// prestataire, coffre de test.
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
  VALID_PROFILE,
} from '../profile-fixtures';

describe('profil du festivalier par lui-même (/me/profile)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let awa: TestCustomer;
  let binta: TestCustomer;
  let other: TestCustomer; // autre prestataire
  let staff: TestPerson;

  const get = (path: string, who: TestCustomer) =>
    request(app.getHttpServer()).get(`/v1${path}`).set(who.headers);
  const put = (path: string, who: TestCustomer, body: unknown, key: string = newKey()) =>
    request(app.getHttpServer())
      .put(`/v1${path}`)
      .set(who.headers)
      .set('Idempotency-Key', key)
      .send(body as object);
  const del = (path: string, who: TestCustomer) =>
    request(app.getHttpServer())
      .delete(`/v1${path}`)
      .set(who.headers)
      .set('Idempotency-Key', newKey());
  const row = async <T>(sql: string, params: unknown[]): Promise<T | undefined> =>
    withOwner(async (db) => (await db.query(sql, params)).rows[0] as T | undefined);

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      awa = await createProfileCustomer(db, w.ops.a);
      binta = await createProfileCustomer(db, w.ops.a);
      other = await createProfileCustomer(db, w.ops.b);
      staff = await createProfileStaff(w.idp, db, w.ops.a);
    });
    app = await createTestApp({ identity: w.idp });
  });

  afterAll(async () => {
    await app.close();
  });

  it('sans profil : valeurs nulles, sans photo, incomplet (aucun refus)', async () => {
    const res = await get('/me/profile', awa);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      birth_date: null,
      sex: null,
      city: null,
      district: null,
      has_photo: false,
      complete: false,
      updated_at: null,
    });
    expect(contractViolations('UserProfile', res.body)).toEqual([]);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('SC-002 : un compte sans profil utilise /me/wallets normalement', async () => {
    const fresh = await withOwner((db) => createProfileCustomer(db, w.ops.a));
    expect((await get('/me/wallets', fresh)).status).toBe(200);
    expect((await get('/me', fresh)).status).toBe(200);
  });

  it('PUT puis GET : profil complet, conforme au contrat', async () => {
    const res = await put('/me/profile', awa, VALID_PROFILE);
    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    expect(res.body).toEqual({});
    const read = await get('/me/profile', awa);
    expect(read.body).toMatchObject({ ...VALID_PROFILE, has_photo: false, complete: true });
    expect(contractViolations('UserProfile', read.body)).toEqual([]);
  });

  it(
    'E12 : lire son profil (last_activity_at) ne change pas updated_at ; une modification ' + 'oui',
    async () => {
      const q = 'SELECT updated_at::text AS u, last_activity_at::text AS a FROM customer_profile';
      const stamps = () =>
        row<{ u: string; a: string }>(`${q} WHERE customer_id = $1`, [awa.customerId]);
      await put('/me/profile', awa, VALID_PROFILE);
      await withOwner((db) =>
        db.query(
          `UPDATE customer_profile SET last_activity_at = last_activity_at - interval '3 days'
          WHERE customer_id = $1`,
          [awa.customerId],
        ),
      );
      const before = await stamps();
      expect((await get('/me/profile', awa)).status).toBe(200);
      const read = await stamps();
      expect(read?.a).not.toBe(before?.a); // la lecture a bien posé last_activity_at
      expect(read?.u).toBe(before?.u);
      await put('/me/profile', awa, { ...VALID_PROFILE, city: 'AutreVille' });
      expect((await stamps())?.u).not.toBe(before?.u);
    },
  );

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
      expect((await put('/me/profile', awa, profile, key)).status).toBe(204);
      const stored = await withOwner(
        async (db) =>
          (
            await db.query(
              'SELECT response_status, response_body::text AS body, response_headers::text AS ' +
                'headers ' +
                'FROM api_idempotency WHERE idempotency_key = $1',
              [key],
            )
          ).rows as { response_status: number; body: string | null; headers: string | null }[],
      );
      expect(stored).toHaveLength(1);
      expect(stored[0]?.response_status).toBe(204);
      const dump = JSON.stringify(stored);
      for (const value of ['1966-07-08', 'FEMALE', 'VilleE11', 'QuartierE11']) {
        expect(dump).not.toContain(value);
      }
      await put('/me/profile', awa, VALID_PROFILE);
    },
  );

  it('city et district facultatifs ; un nouveau PUT remplace tout', async () => {
    const res = await put('/me/profile', binta, { birth_date: '2001-02-03', sex: 'UNDISCLOSED' });
    expect(res.status).toBe(204);
    expect((await get('/me/profile', binta)).body).toMatchObject({
      city: null,
      district: null,
      sex: 'UNDISCLOSED',
      complete: true,
    });
    await put('/me/profile', binta, { birth_date: '2001-02-04', sex: 'MALE', city: 'Thiès' });
    const again = await get('/me/profile', binta);
    expect(again.body).toMatchObject({ birth_date: '2001-02-04', sex: 'MALE', city: 'Thiès' });
  });

  describe('validation (rien n écrit, aucune valeur dans l erreur)', () => {
    const SECRET = 'VALEUR-SECRETE-DU-PROFIL';
    it.each([
      ['birth_date absente', { sex: 'MALE' }],
      ['sex absent', { birth_date: '1990-01-01' }],
      ['sex hors liste', { birth_date: '1990-01-01', sex: SECRET }],
      ['date mal formée', { birth_date: SECRET, sex: 'MALE' }],
      ['date impossible', { birth_date: '2023-02-30', sex: 'MALE' }],
      ['city vide', { birth_date: '1990-01-01', sex: 'MALE', city: '' }],
      ['district vide', { birth_date: '1990-01-01', sex: 'MALE', district: '' }],
      ['city trop longue', { birth_date: '1990-01-01', sex: 'MALE', city: SECRET.repeat(5) }],
      ['champ inconnu', { birth_date: '1990-01-01', sex: 'MALE', [SECRET]: 1 }],
      ['corps non objet', [SECRET]],
    ])('%s : 422 VALIDATION_FAILED', async (_name, body) => {
      const res = await put('/me/profile', binta, body);
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('VALIDATION_FAILED');
      expect(JSON.stringify(res.body)).not.toContain(SECRET);
    });

    it('date future : 422 PROFILE_BIRTH_DATE_INVALID (CL083), profil inchangé', async () => {
      const before = await get('/me/profile', binta);
      const res = await put('/me/profile', binta, { birth_date: '2999-01-01', sex: 'MALE' });
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('PROFILE_BIRTH_DATE_INVALID');
      expect(JSON.stringify(res.body)).not.toContain('2999');
      expect((await get('/me/profile', binta)).body).toEqual(before.body);
    });

    it('date avant 1900 : 422 PROFILE_BIRTH_DATE_INVALID', async () => {
      const res = await put('/me/profile', binta, { birth_date: '1899-12-31', sex: 'MALE' });
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('PROFILE_BIRTH_DATE_INVALID');
    });

    it('sans Idempotency-Key : refusé, rien d écrit', async () => {
      const res = await request(app.getHttpServer())
        .put('/v1/me/profile')
        .set(binta.headers)
        .send({ birth_date: '1980-01-01', sex: 'MALE' });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
      expect((await get('/me/profile', binta)).body.birth_date).toBe('2001-02-04');
    });
  });

  it(
    'rejeu idempotent du PUT : même réponse, une clé réutilisée avec un autre corps est ' +
      'refusée',
    async () => {
      const key = newKey();
      const body = { birth_date: '1985-06-07', sex: 'FEMALE', city: 'Kaolack' };
      const first = await put('/me/profile', binta, body, key);
      const replay = await put('/me/profile', binta, body, key);
      expect(replay.status).toBe(first.status);
      expect(replay.body).toEqual(first.body);
      expect(replay.headers['idempotency-replayed']).toBe('true');
      const reused = await put('/me/profile', binta, { ...body, city: 'Autre' }, key);
      expect(reused.status).toBe(409);
      expect(reused.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
    },
  );

  it(
    'deux comptes, deux jeux : jamais le profil d un autre (même prestataire, autre ' +
      'prestataire)',
    async () => {
      await put('/me/profile', other, {
        birth_date: '1970-01-01',
        sex: 'MALE',
        city: 'Ailleurs',
      });
      const a = (await get('/me/profile', awa)).body;
      const b = (await get('/me/profile', binta)).body;
      const o = (await get('/me/profile', other)).body;
      expect(a.city).toBe('Dakar');
      expect(b.city).toBe('Kaolack');
      expect(o.city).toBe('Ailleurs');
    },
  );

  describe('dernière activité (E8)', () => {
    const activity = (who: TestCustomer) =>
      row<{ older: boolean; recent: boolean }>(
        `SELECT last_activity_at < clock_timestamp() - interval '1 day' AS older,
                last_activity_at > clock_timestamp() - interval '1 minute' AS recent
           FROM customer_profile WHERE customer_id = $1`,
        [who.customerId],
      );
    const setActivity = (who: TestCustomer, interval: string) =>
      withOwner((db) =>
        db.query(
          `UPDATE customer_profile SET last_activity_at = clock_timestamp() - $2::interval
            WHERE customer_id = $1`,
          [who.customerId, interval],
        ),
      );

    it('la lecture de son profil repose la dernière activité après plus d un jour', async () => {
      await setActivity(awa, '3 days');
      expect((await activity(awa))?.older).toBe(true);
      expect((await get('/me/profile', awa)).status).toBe(200);
      expect((await activity(awa))?.recent).toBe(true);
    });

    it('au plus une écriture par jour : une activité récente n est pas réécrite', async () => {
      await setActivity(awa, '2 hours');
      expect((await get('/me/profile', awa)).status).toBe(200);
      const after = await row<{ recent: boolean }>(
        `SELECT last_activity_at > clock_timestamp() - interval '1 minute' AS recent
           FROM customer_profile WHERE customer_id = $1`,
        [awa.customerId],
      );
      expect(after?.recent).toBe(false);
    });

    it('l écriture du profil pose la dernière activité', async () => {
      await setActivity(awa, '5 days');
      await put('/me/profile', awa, VALID_PROFILE);
      expect((await activity(awa))?.recent).toBe(true);
    });
  });

  describe('photo', () => {
    it('sans photo : GET 404, DELETE 204', async () => {
      expect((await get('/me/profile/photo', other)).status).toBe(404);
      expect((await del('/me/profile/photo', other)).status).toBe(204);
    });

    it(
      'PNG déposé : 204, relu à l identique en JSON, chiffré en base, has_photo ' + 'vrai',
      async () => {
        const res = await put('/me/profile/photo', awa, photoBody(PNG_1X1));
        expect(res.status).toBe(204);
        const read = await get('/me/profile/photo', awa);
        expect(read.status).toBe(200);
        expect(read.body).toEqual(photoBody(PNG_1X1));
        expect(contractViolations('ProfilePhoto', read.body)).toEqual([]);
        expect(read.headers['cache-control']).toBe('no-store');
        const stored = await row<{ ciphertext: Buffer; media_type: string }>(
          `SELECT ciphertext, media_type FROM profile_photo
          WHERE owner_type = 'CUSTOMER' AND owner_id = $1`,
          [awa.customerId],
        );
        expect(stored?.media_type).toBe('image/png');
        expect(stored?.ciphertext.includes(PNG_1X1)).toBe(false);
        expect((await get('/me/profile', awa)).body.has_photo).toBe(true);
      },
    );

    it('JPEG remplace le PNG ; rejeu de la même clé : même réponse', async () => {
      const key = newKey();
      expect(
        (await put('/me/profile/photo', awa, photoBody(JPEG_MINIMAL, 'image/jpeg'), key)).status,
      ).toBe(204);
      const replay = await put(
        '/me/profile/photo',
        awa,
        photoBody(JPEG_MINIMAL, 'image/jpeg'),
        key,
      );
      expect(replay.status).toBe(204);
      expect(replay.headers['idempotency-replayed']).toBe('true');
      const read = await get('/me/profile/photo', awa);
      expect(read.body).toEqual(photoBody(JPEG_MINIMAL, 'image/jpeg'));
    });

    it('la photo d un compte n est jamais servie à un autre', async () => {
      expect((await get('/me/profile/photo', binta)).status).toBe(404);
      expect((await get('/me/profile/photo', other)).status).toBe(404);
      expect((await get('/me/profile', binta)).body.has_photo).toBe(false);
    });

    it.each([
      ['GIF', photoBody(GIF_MINIMAL, 'image/png')],
      ['GIF annoncé en gif', photoBody(GIF_MINIMAL, 'image/gif')],
      ['media_type menteur (octets PNG, JPEG annoncé)', photoBody(PNG_1X1, 'image/jpeg')],
      ['media_type menteur (octets JPEG, PNG annoncé)', photoBody(JPEG_MINIMAL, 'image/png')],
      ['base64 invalide', { media_type: 'image/png', data_base64: '***pas-du-base64***' }],
      ['octets quelconques', photoBody(Buffer.from('<svg xmlns="x"></svg>'), 'image/png')],
      ['data_base64 absent', { media_type: 'image/png' }],
    ])('%s : 422 PROFILE_PHOTO_INVALID, photo précédente intacte', async (_name, body) => {
      const before = await get('/me/profile/photo', awa);
      const res = await put('/me/profile/photo', awa, body);
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('PROFILE_PHOTO_INVALID');
      expect(JSON.stringify(res.body)).not.toContain('svg');
      expect((await get('/me/profile/photo', awa)).body).toEqual(before.body);
    });

    it('plus de 2 Mio décodés (corps sous 3 Mio) : 422 PROFILE_PHOTO_INVALID', async () => {
      const big = Buffer.concat([PNG_1X1, Buffer.alloc(2_097_152 - PNG_1X1.length + 1)]);
      const res = await put('/me/profile/photo', awa, photoBody(big));
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('PROFILE_PHOTO_INVALID');
    });

    it('corps de plus de 3 Mio : 413 PAYLOAD_TOO_LARGE, photo précédente intacte', async () => {
      const before = await get('/me/profile/photo', awa);
      const res = await put('/me/profile/photo', awa, {
        media_type: 'image/png',
        data_base64: 'A'.repeat(3 * 1_048_576 + 1),
      });
      expect(res.status).toBe(413);
      expect(res.body.code).toBe('PAYLOAD_TOO_LARGE');
      expect((await get('/me/profile/photo', awa)).body).toEqual(before.body);
    });

    it(
      'la limite de 3 Mio est propre aux routes de photo : ailleurs, le corps de plus de ' +
        '100 ko est refusé',
      async () => {
        const before = await get('/me/profile', awa);
        const res = await put('/me/profile', awa, { ...VALID_PROFILE, city: 'x'.repeat(200_000) });
        expect(res.status).toBeGreaterThanOrEqual(400);
        expect((await get('/me/profile', awa)).body).toEqual(before.body);
      },
    );

    it(
      'E10 : déposer une photo sur un profil anonymisé le remet à jour (sinon elle ' +
        'échapperait à la purge)',
      async () => {
        const ghost = await withOwner(async (db) => {
          const c = await createProfileCustomer(db, w.ops.a);
          await db.query(
            `INSERT INTO customer_profile (customer_id, operator_id, anonymized_at,
              last_activity_at)
           VALUES ($1, $2, clock_timestamp(), clock_timestamp() - interval '400 days')`,
            [c.customerId, w.ops.a],
          );
          return c;
        });
        expect((await put('/me/profile/photo', ghost, photoBody(PNG_1X1))).status).toBe(204);
        const after = await row<{ anonymized: boolean; recent: boolean }>(
          `SELECT anonymized_at IS NOT NULL AS anonymized,
                last_activity_at > clock_timestamp() - interval '1 minute' AS recent
           FROM customer_profile WHERE customer_id = $1`,
          [ghost.customerId],
        );
        expect(after).toEqual({ anonymized: false, recent: true });
      },
    );

    it('E10 : une photo sans profil crée la ligne de profil, vide', async () => {
      const fresh = await withOwner((db) => createProfileCustomer(db, w.ops.a));
      expect((await put('/me/profile/photo', fresh, photoBody(PNG_1X1))).status).toBe(204);
      const profile = await get('/me/profile', fresh);
      expect(profile.body).toMatchObject({ birth_date: null, has_photo: true, complete: false });
      expect(
        await row(`SELECT 1 FROM customer_profile WHERE customer_id = $1`, [fresh.customerId]),
      ).toBeDefined();
    });

    it(
      'suppression : 204, puis lecture 404, has_photo faux ; nouvelle suppression ' + '204',
      async () => {
        expect((await del('/me/profile/photo', awa)).status).toBe(204);
        expect((await get('/me/profile/photo', awa)).status).toBe(404);
        expect((await get('/me/profile', awa)).body.has_photo).toBe(false);
        expect((await del('/me/profile/photo', awa)).status).toBe(204);
        expect(
          await row(`SELECT 1 FROM profile_photo WHERE owner_id = $1`, [awa.customerId]),
        ).toBeUndefined();
      },
    );
  });

  describe('jetons croisés', () => {
    const bearer = (person: TestPerson) => ({ Authorization: `Bearer ${person.token}` });

    it.each([
      ['GET', '/v1/me/profile'],
      ['PUT', '/v1/me/profile'],
      ['GET', '/v1/me/profile/photo'],
      ['PUT', '/v1/me/profile/photo'],
      ['DELETE', '/v1/me/profile/photo'],
    ])('jeton du personnel refusé sur %s %s', async (method, path) => {
      const res = await request(app.getHttpServer())
        [method.toLowerCase() as 'get'](path)
        .set(bearer(staff))
        .set('Idempotency-Key', newKey())
        .send(method === 'PUT' ? VALID_PROFILE : undefined);
      expect([401, 403]).toContain(res.status);
    });

    it.each([
      ['GET', '/v1/staff/me/profile'],
      ['PUT', '/v1/staff/me/profile'],
      ['GET', '/v1/staff/me/profile/photo'],
      ['PUT', '/v1/staff/me/profile/photo'],
      ['DELETE', '/v1/staff/me/profile/photo'],
    ])('jeton du festivalier refusé sur %s %s', async (method, path) => {
      const res = await request(app.getHttpServer())
        [method.toLowerCase() as 'get'](path)
        .set(awa.headers)
        .set('Idempotency-Key', newKey())
        .send(method === 'PUT' ? VALID_PROFILE : undefined);
      expect([401, 403]).toContain(res.status);
    });

    it('sans jeton : 401', async () => {
      expect((await request(app.getHttpServer()).get('/v1/me/profile')).status).toBe(401);
    });
  });
});
