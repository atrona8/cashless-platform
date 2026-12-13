// Intégration (mission K, WP07 ; FR-005, E4, E5, E6, E9) : vérification du numéro du personnel par
// code (`/staff/me/phone-verification`, `/confirm`), personne de la plateforme comprise.
import { createHmac, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../../../src/config/config';
import { deriveCustomerKey } from '../../../../src/customer-identity/customer-keys';
import { freshPhone } from '../../../support/customer-auth';
import { withOwner } from '../../../support/db';
import type { TestPerson } from '../../../support/fake-idp';
import {
  createMediaWorld,
  ownerRows as rows,
  type MediaWorld,
} from '../../../support/media-fixtures';
import type { RecordingSender } from '../../../support/otp-fixtures';
import { customerWithPhone, phoneApp, post, wrong } from './phone-fixtures';

describe('vérification du numéro du personnel par code', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let sender: RecordingSender;

  beforeAll(async () => {
    w = await createMediaWorld();
    ({ app, sender } = await phoneApp(w));
  });
  afterAll(async () => {
    await app.close();
  });

  const auth = (who: TestPerson) => ({ Authorization: `Bearer ${who.token}` });
  /** Personne neuve d'un prestataire (ou de la plateforme si `operatorId` est NULL). */
  const person = (operatorId: string | null = w.ops.a): Promise<TestPerson> =>
    withOwner((db) =>
      w.idp.createPerson(db, {
        operatorId,
        roles:
          operatorId === null
            ? [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }]
            : [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: operatorId }],
      }),
    );
  const ask = (who: TestPerson, phone: string) =>
    post(app, '/staff/me/phone-verification', auth(who), { phone, channel: 'SMS' });
  const confirm = (who: TestPerson, id: unknown, code: string, key?: string) =>
    post(app, '/staff/me/phone-verification/confirm', auth(who), { challenge_id: id, code }, key);
  const userRow = async (who: TestPerson) =>
    (
      await rows<{ phone: string | null; verified: boolean }>(
        'SELECT phone, phone_verified_at IS NOT NULL AS verified FROM app_user WHERE id = $1',
        [who.userId],
      )
    )[0]!;
  const challenge = async (id: string) =>
    (
      await rows<{ attempts: number; consumed: boolean; invalidated: boolean; hash: Buffer }>(
        `SELECT attempts, consumed_at IS NOT NULL AS consumed, invalidated_at IS NOT NULL AS
          invalidated,
                code_hash AS hash FROM staff_phone_challenge WHERE id = $1`,
        [id],
      )
    )[0]!;
  const started = async (operatorId: string | null = w.ops.a) => {
    const who = await person(operatorId);
    const phone = freshPhone();
    const res = await ask(who, phone);
    expect(res.status).toBe(202);
    return { who, phone, id: res.body.challenge_id as string, code: sender.lastCode(phone) };
  };

  it('bon code : numéro posé et vérifié, aucun corps, numéro lu à jour', async () => {
    const s = await started();
    expect(await userRow(s.who)).toMatchObject({ verified: false });
    const res = await confirm(s.who, s.id, s.code);
    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    expect(res.body).toEqual({});
    expect(await userRow(s.who)).toEqual({ phone: s.phone, verified: true });
    expect((await challenge(s.id)).consumed).toBe(true);
  });

  it('E11 : le registre d’idempotence ne garde ni le numéro ni une valeur du profil', async () => {
    for (const operatorId of [w.ops.a, null]) {
      const who = await person(operatorId);
      const phone = freshPhone();
      const askKey = randomUUID();
      const confirmKey = randomUUID();
      const asked = await post(
        app,
        '/staff/me/phone-verification',
        auth(who),
        { phone, channel: 'SMS' },
        askKey,
      );
      expect(asked.status).toBe(202);
      const done = await confirm(who, asked.body.challenge_id, sender.lastCode(phone), confirmKey);
      expect(done.status).toBe(204);
      const stored = await rows<{ row: string; status: number; body: unknown }>(
        `SELECT row_to_json(t)::text AS row, response_status AS status, response_body AS body
           FROM api_idempotency t WHERE idempotency_key = ANY($1)`,
        [[askKey, confirmKey]],
      );
      expect(stored).toHaveLength(2);
      expect(stored.find((r) => r.status === 204)!.body).toBeNull();
      for (const r of stored) expect(r.row).not.toContain(phone);
      expect(await userRow(who)).toEqual({ phone, verified: true });
    }
  });

  it('personne de la plateforme : même parcours, par les fonctions de la base', async () => {
    const s = await started(null);
    const res = await confirm(s.who, s.id, s.code);
    expect(res.status).toBe(204);
    expect(await userRow(s.who)).toEqual({ phone: s.phone, verified: true });
  });

  it(
    'la demande rend un identifiant et 300 s, jamais le code ; l’empreinte porte le préfixe ' +
      'de domaine',
    async () => {
      const s = await started();
      const res = await ask(s.who, freshPhone());
      expect(Object.keys(res.body).sort()).toEqual(['challenge_id', 'expires_in']);
      expect(res.body.expires_in).toBe(300);
      expect(res.headers['x-test-otp-code']).toBeUndefined();
      // Empreinte recalculée ici, indépendamment du service :
      // HMAC('staff-phone:<personne>:<code>').
      const key = deriveCustomerKey(
        app.get<AppConfig>(APP_CONFIG, { strict: false }).customerAuthHmacKey,
        'otpCode',
      );
      const expected = createHmac('sha256', key)
        .update(`staff-phone:${s.who.userId}:${s.code}`, 'utf8')
        .digest();
      expect((await challenge(s.id)).hash.equals(expected)).toBe(true);
      const undomained = createHmac('sha256', key)
        .update(`${s.who.userId}:${s.code}`, 'utf8')
        .digest();
      expect((await challenge(s.id)).hash.equals(undomained)).toBe(false);
    },
  );

  it(
    'code faux : 422 OTP_INVALID, numéro non posé ; bon code ensuite : 204 ; rejeu : ' + '422',
    async () => {
      const s = await started();
      const bad = await confirm(s.who, s.id, wrong(s.code));
      expect(bad.status).toBe(422);
      expect(bad.body.code).toBe('OTP_INVALID');
      expect(await userRow(s.who)).toMatchObject({ verified: false });
      expect((await confirm(s.who, s.id, s.code)).status).toBe(204);
      const replay = await confirm(s.who, s.id, s.code);
      expect(replay.status).toBe(422);
      expect(replay.body.code).toBe('OTP_INVALID');
    },
  );

  it(
    '5 essais faux : les essais survivent à l’erreur (transaction propre), 429 au 5e, bon ' +
      'code refusé ensuite',
    async () => {
      const s = await started();
      for (let i = 1; i < 5; i += 1) {
        expect((await confirm(s.who, s.id, wrong(s.code))).status).toBe(422);
        expect((await challenge(s.id)).attempts).toBe(i);
      }
      const fifth = await confirm(s.who, s.id, wrong(s.code));
      expect(fifth.status).toBe(429);
      expect(fifth.body.code).toBe('OTP_RATE_LIMITED');
      expect(Number(fifth.headers['retry-after'])).toBeGreaterThan(0);
      expect(await challenge(s.id)).toMatchObject({ attempts: 5, invalidated: true });
      expect((await confirm(s.who, s.id, s.code)).status).toBe(422);
      expect(await userRow(s.who)).toMatchObject({ verified: false });
    },
  );

  it(
    '4e demande en 15 min : 429 OTP_RATE_LIMITED, Retry-After 900 ; 3 demandes ' + 'passent',
    async () => {
      const who = await person();
      for (let i = 0; i < 3; i += 1) expect((await ask(who, freshPhone())).status).toBe(202);
      const fourth = await ask(who, freshPhone());
      expect(fourth.status).toBe(429);
      expect(fourth.body.code).toBe('OTP_RATE_LIMITED');
      expect(fourth.headers['retry-after']).toBe('900');
    },
  );

  it(
    'le code d’une autre personne est refusé sans effet (ni essai compté, ni ' + 'consommation)',
    async () => {
      const s = await started();
      const other = await person();
      const res = await confirm(other, s.id, s.code);
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('OTP_INVALID');
      expect(await challenge(s.id)).toMatchObject({
        attempts: 0,
        consumed: false,
        invalidated: false,
      });
      expect(await userRow(other)).toMatchObject({ verified: false });
      expect((await confirm(s.who, s.id, s.code)).status).toBe(204);
    },
  );

  it(
    'E6 : le même numéro est accepté pour une personne d’un autre prestataire (unicité par ' +
      'prestataire)',
    async () => {
      const a = await started(w.ops.a);
      expect((await confirm(a.who, a.id, a.code)).status).toBe(204);
      const b = await person(w.ops.b);
      const res = await ask(b, a.phone);
      expect(res.status).toBe(202);
      const done = await confirm(b, res.body.challenge_id, sender.lastCode(a.phone));
      expect(done.status).toBe(204);
      expect(await userRow(b)).toEqual({ phone: a.phone, verified: true });
      expect(await userRow(a.who)).toEqual({ phone: a.phone, verified: true });
    },
  );

  it(
    'E9 : numéro déjà vérifié par une autre personne du prestataire, même réponse à la ' +
      'demande, 409 à la confirmation',
    async () => {
      const holder = await started();
      expect((await confirm(holder.who, holder.id, holder.code)).status).toBe(204);
      const who = await person();
      const free = await ask(who, freshPhone());
      const taken = await ask(who, holder.phone);
      expect(taken.status).toBe(free.status);
      expect(Object.keys(taken.body).sort()).toEqual(Object.keys(free.body).sort());
      expect(taken.body.expires_in).toBe(free.body.expires_in);
      expect(Object.keys(taken.headers).sort()).toEqual(Object.keys(free.headers).sort());
      expect(sender.count(holder.phone)).toBe(2);
      const refused = await confirm(who, taken.body.challenge_id, sender.lastCode(holder.phone));
      expect(refused.status).toBe(409);
      expect(refused.body.code).toBe('PHONE_UNAVAILABLE');
      const text = JSON.stringify(refused.body);
      for (const secret of [holder.phone, holder.who.userId, who.userId, w.ops.a])
        expect(text).not.toContain(secret);
      expect(await userRow(who)).toMatchObject({ verified: false });
      expect(await userRow(holder.who)).toEqual({ phone: holder.phone, verified: true });
      expect((await challenge(taken.body.challenge_id)).consumed).toBe(false);
    },
  );

  it(
    'le numéro d’un festivalier n’empêche rien : la table du personnel est ' + 'distincte',
    async () => {
      const phone = freshPhone();
      await customerWithPhone(w.ops.a, phone);
      const who = await person();
      const res = await ask(who, phone);
      expect(res.status).toBe(202);
      expect((await confirm(who, res.body.challenge_id, sender.lastCode(phone))).status).toBe(204);
    },
  );

  it(
    'garde : sans jeton 401 ; jeton festivalier refusé ; corps invalide 422 ; code expiré ' + '422',
    async () => {
      const who = await person();
      expect(
        (await post(app, '/staff/me/phone-verification', {}, { phone: freshPhone() })).status,
      ).toBe(401);
      const customer = await customerWithPhone(w.ops.a, freshPhone());
      expect([401, 403]).toContain(
        (await post(app, '/staff/me/phone-verification', customer.headers, { phone: freshPhone() }))
          .status,
      );
      expect((await ask(who, '0612345678')).status).toBe(422);
      expect((await confirm(who, randomUUID(), 'abc')).status).toBe(422);
      expect((await confirm(who, randomUUID(), '123456')).status).toBe(422);
      const s = await started();
      await rows(
        `UPDATE staff_phone_challenge SET expires_at = created_at + interval '1 millisecond' WHERE
          id = $1`,
        [s.id],
      );
      expect((await confirm(s.who, s.id, s.code)).status).toBe(422);
    },
  );
});
