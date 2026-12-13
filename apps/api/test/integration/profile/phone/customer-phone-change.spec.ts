// Intégration (mission K, WP07 ; FR-005, NFR-004, E2, E9) : changement du numéro du festivalier par
// code envoyé au NOUVEAU numéro (`/me/phone-change`, `/me/phone-change/confirm`).
import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  CustomerAuthService,
  OTP_BLOCK_MINUTES,
  OTP_MAX_ATTEMPTS,
  OTP_PHONE_MAX,
  OTP_PHONE_WINDOW_MINUTES,
  OTP_TTL_SECONDS,
} from '../../../../src/customer-auth/customer-auth.service';
import { TenantTx } from '../../../../src/db/tenant-tx';
import { createPublicCode, exchange, freshPhone, requestOtp } from '../../../support/customer-auth';
import type { TestCustomer } from '../../../support/fake-customer';
import {
  createMediaWorld,
  ownerRows as rows,
  type MediaWorld,
} from '../../../support/media-fixtures';
import type { RecordingSender } from '../../../support/otp-fixtures';
import { customerWithPhone, phoneApp, post, wrong } from './phone-fixtures';

describe('changement du numéro du festivalier par code', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let sender: RecordingSender;
  let publicCode: string;

  beforeAll(async () => {
    w = await createMediaWorld();
    publicCode = await createPublicCode(w.ops.a);
    ({ app, sender } = await phoneApp(w));
  });
  afterAll(async () => {
    await app.close();
  });

  const ask = (who: TestCustomer, phone: string) =>
    post(app, '/me/phone-change', who.headers, { phone, channel: 'SMS' });
  const confirm = (who: TestCustomer, id: unknown, code: string, key?: string) =>
    post(app, '/me/phone-change/confirm', who.headers, { challenge_id: id, code }, key);
  const phoneOf = async (who: TestCustomer) =>
    (
      await rows<{ phone: string }>('SELECT phone FROM customer_identity WHERE customer_id = $1', [
        who.customerId,
      ])
    )[0]!.phone;
  const challenge = async (id: string) =>
    (
      await rows<{ attempts: number; consumed: boolean; invalidated: boolean; subject: string }>(
        `SELECT attempts, consumed_at IS NOT NULL AS consumed, invalidated_at IS NOT NULL AS
          invalidated,
                subject_id AS subject FROM otp_challenge WHERE id = $1`,
        [id],
      )
    )[0]!;
  /** Compte, nouveau numéro et défi demandé (le code est lu chez l'envoyeur d'enregistrement). */
  const started = async () => {
    const oldPhone = freshPhone();
    const who = await customerWithPhone(w.ops.a, oldPhone);
    const phone = freshPhone();
    const res = await ask(who, phone);
    expect(res.status).toBe(202);
    return {
      who,
      oldPhone,
      phone,
      id: res.body.challenge_id as string,
      code: sender.lastCode(phone),
    };
  };

  it(
    'bon code : numéro changé et vérifié, aucun corps, connexion possible par le nouveau ' +
      'numéro',
    async () => {
      const s = await started();
      expect(Object.keys((await ask(s.who, freshPhone())).body).sort()).toEqual([
        'challenge_id',
        'expires_in',
      ]);
      // La seconde demande a remplacé le code vivant du compte pour un AUTRE numéro : le premier
      // défi
      // reste valable.
      const res = await confirm(s.who, s.id, s.code);
      expect(res.status).toBe(204);
      expect(res.text).toBe('');
      expect(res.body).toEqual({});
      expect(await phoneOf(s.who)).toBe(s.phone);
      const login = await requestOtp(app, { phone: s.phone, operator_code: publicCode });
      const done = await exchange(app, {
        otp_request_id: login.body.otp_request_id,
        code: sender.lastCode(s.phone),
      });
      expect(done.status).toBe(200);
      const accounts = await rows(
        'SELECT customer_id FROM customer_identity WHERE operator_id = $1 AND phone = $2',
        [w.ops.a, s.phone],
      );
      expect(accounts).toEqual([{ customer_id: s.who.customerId }]);
    },
  );

  it('E11 : le registre d’idempotence ne garde ni le numéro ni une valeur du profil', async () => {
    const s = await started();
    await rows(
      `INSERT INTO customer_profile (customer_id, operator_id, birth_date, sex, city, district)
       VALUES ($1, $2, DATE '1990-04-05', 'FEMALE', 'Saint-Louis-Test', 'Quartier-Test')`,
      [s.who.customerId, w.ops.a],
    );
    const confirmKey = randomUUID();
    const done = await confirm(s.who, s.id, s.code, confirmKey);
    expect(done.status).toBe(204);
    const stored = await rows<{ row: string; status: number; body: unknown }>(
      `SELECT row_to_json(t)::text AS row, response_status AS status, response_body AS body
         FROM api_idempotency t WHERE idempotency_key = $1`,
      [confirmKey],
    );
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ status: 204, body: null });
    for (const r of stored)
      for (const leak of [s.phone, s.oldPhone, '1990-04-05', 'Saint-Louis-Test', 'Quartier-Test'])
        expect(r.row).not.toContain(leak);
    // Rejeu de la même clé : même statut, toujours aucun corps.
    const replay = await confirm(s.who, s.id, s.code, confirmKey);
    expect(replay.status).toBe(204);
    expect(replay.text).toBe('');
    // La lecture rend le numéro à jour.
    expect(await phoneOf(s.who)).toBe(s.phone);
  });

  it(
    'la demande ne rend jamais le code (corps ni en-tête, envoyeur réel) et son défi porte ' +
      'le compte',
    async () => {
      const s = await started();
      const res = await ask(s.who, freshPhone());
      expect(res.headers['x-test-otp-code']).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain(s.code);
      expect(res.body.expires_in).toBe(300);
      expect((await challenge(s.id)).subject).toBe(s.who.customerId);
    },
  );

  it(
    'code faux : 422 OTP_INVALID, ancien numéro gardé ; le bon code passe ensuite, une ' +
      'seule fois',
    async () => {
      const s = await started();
      const bad = await confirm(s.who, s.id, wrong(s.code));
      expect(bad.status).toBe(422);
      expect(bad.body.code).toBe('OTP_INVALID');
      expect(await phoneOf(s.who)).toBe(s.oldPhone);
      expect(await confirm(s.who, s.id, s.code)).toMatchObject({ status: 204 });
      // Rejeu de la confirmation (autre clé d'idempotence) : refusé, numéro inchangé.
      const replay = await confirm(s.who, s.id, s.code);
      expect(replay.status).toBe(422);
      expect(replay.body.code).toBe('OTP_INVALID');
      expect(await phoneOf(s.who)).toBe(s.phone);
    },
  );

  it(
    '5 essais faux : les essais survivent à l’erreur (transaction propre), numéro bloqué, ' +
      'bon code refusé',
    async () => {
      const s = await started();
      for (let i = 1; i < OTP_MAX_ATTEMPTS; i += 1) {
        const res = await confirm(s.who, s.id, wrong(s.code));
        expect(res.status).toBe(422);
        expect((await challenge(s.id)).attempts).toBe(i);
      }
      const fifth = await confirm(s.who, s.id, wrong(s.code));
      expect(fifth.status).toBe(429);
      expect(fifth.body.code).toBe('OTP_RATE_LIMITED');
      expect(Number(fifth.headers['retry-after'])).toBeGreaterThan(0);
      expect(await challenge(s.id)).toMatchObject({ attempts: 5, invalidated: true });
      const blocked = await rows(
        'SELECT 1 FROM otp_phone_block WHERE operator_id = $1 AND phone = $2 AND blocked_until ' +
          '> now()',
        [w.ops.a, s.phone],
      );
      expect(blocked).toHaveLength(1);
      const after = await confirm(s.who, s.id, s.code);
      expect([422, 429]).toContain(after.status);
      expect(await phoneOf(s.who)).toBe(s.oldPhone);
    },
  );

  it(
    'un code de CONNEXION présenté ici est refusé sans compter d’essai, et ' + 'inversement',
    async () => {
      const s = await started();
      const login = await requestOtp(app, { phone: s.phone, operator_code: publicCode });
      const loginCode = sender.lastCode(s.phone);
      const loginId = (login.body.otp_request_id as string).slice(4);
      const res = await confirm(s.who, loginId, loginCode);
      expect(res.status).toBe(422);
      expect(res.body.code).toBe('OTP_INVALID');
      expect((await challenge(loginId)).attempts).toBe(0);
      expect(await phoneOf(s.who)).toBe(s.oldPhone);
      // Le code du changement de numéro n'ouvre pas de session non plus.
      const asLogin = await exchange(app, { otp_request_id: `otp_${s.id}`, code: s.code });
      expect(asLogin.status).toBe(422);
      expect((await challenge(s.id)).attempts).toBe(0);
    },
  );

  it(
    'le code d’un autre compte est refusé sans effet (ni essai compté, ni consommation) ; ' +
      'autre prestataire aussi',
    async () => {
      const s = await started();
      const other = await customerWithPhone(w.ops.a, freshPhone());
      const foreign = await customerWithPhone(w.ops.b, freshPhone());
      for (const who of [other, foreign]) {
        const res = await confirm(who, s.id, s.code);
        expect(res.status).toBe(422);
        expect(res.body.code).toBe('OTP_INVALID');
      }
      expect(await challenge(s.id)).toMatchObject({
        attempts: 0,
        consumed: false,
        invalidated: false,
      });
      expect(await confirm(s.who, s.id, s.code)).toMatchObject({ status: 204 });
    },
  );

  it(
    '4e demande en 15 min pour un numéro : 429 avec Retry-After ; 3 demandes ' + 'passent',
    async () => {
      const who = await customerWithPhone(w.ops.a, freshPhone());
      const phone = freshPhone();
      for (let i = 0; i < 3; i += 1) expect((await ask(who, phone)).status).toBe(202);
      const fourth = await ask(who, phone);
      expect(fourth.status).toBe(429);
      expect(fourth.body.code).toBe('OTP_RATE_LIMITED');
      expect(Number(fourth.headers['retry-after'])).toBeGreaterThan(0);
    },
  );

  it(
    'E9 : la demande rend la même réponse pour un numéro libre et pour un numéro pris, et ' +
      'le code part',
    async () => {
      const who = await customerWithPhone(w.ops.a, freshPhone());
      const takenPhone = freshPhone();
      const holder = await customerWithPhone(w.ops.a, takenPhone);
      const freePhone = freshPhone();
      const free = await ask(who, freePhone);
      const taken = await ask(who, takenPhone);
      expect(taken.status).toBe(free.status);
      expect(Object.keys(taken.body).sort()).toEqual(Object.keys(free.body).sort());
      expect(taken.body.expires_in).toBe(free.body.expires_in);
      expect(Object.keys(taken.headers).sort()).toEqual(Object.keys(free.headers).sort());
      expect(sender.count(freePhone)).toBe(1);
      expect(sender.count(takenPhone)).toBe(1);
      expect(await phoneOf(holder)).toBe(takenPhone);
    },
  );

  it(
    'numéro pris : 409 PHONE_UNAVAILABLE seulement à la confirmation, message neutre, rien ' +
      'consommé',
    async () => {
      const who = await customerWithPhone(w.ops.a, freshPhone());
      const takenPhone = freshPhone();
      const holder = await customerWithPhone(w.ops.a, takenPhone);
      const res = await ask(who, takenPhone);
      const code = sender.lastCode(takenPhone);
      const refused = await confirm(who, res.body.challenge_id, code);
      expect(refused.status).toBe(409);
      expect(refused.body.code).toBe('PHONE_UNAVAILABLE');
      const text = JSON.stringify(refused.body);
      for (const secret of [takenPhone, holder.customerId, who.customerId, w.ops.a])
        expect(text).not.toContain(secret);
      expect(await phoneOf(who)).not.toBe(takenPhone);
      expect(await phoneOf(holder)).toBe(takenPhone);
      expect(await challenge(res.body.challenge_id)).toMatchObject({ consumed: false });
    },
  );

  it('numéro identique au sien : 422 ; code expiré : 422 ; mauvais format : 422', async () => {
    const own = freshPhone();
    const who = await customerWithPhone(w.ops.a, own);
    const same = await ask(who, own);
    expect(same.status).toBe(422);
    expect(JSON.stringify(same.body)).not.toContain(own);
    expect((await ask(who, '0612345678')).status).toBe(422);
    const s = await started();
    await rows(
      `UPDATE otp_challenge SET expires_at = created_at + interval '1 millisecond' WHERE id = $1`,
      [s.id],
    );
    const late = await confirm(s.who, s.id, s.code);
    expect(late.status).toBe(422);
    expect(late.body.code).toBe('OTP_INVALID');
    expect(await phoneOf(s.who)).toBe(s.oldPhone);
  });

  it(
    'garde : sans jeton 401 ; jeton du personnel refusé ; corps invalide 422 ; clé ' +
      'd’idempotence exigée',
    async () => {
      const who = await customerWithPhone(w.ops.a, freshPhone());
      expect((await post(app, '/me/phone-change', {}, { phone: freshPhone() })).status).toBe(401);
      const staff = { Authorization: `Bearer ${w.cashierA.token}` };
      expect([401, 403]).toContain(
        (await post(app, '/me/phone-change', staff, { phone: freshPhone() })).status,
      );
      expect((await confirm(who, 'pas-un-uuid', '123456')).status).toBe(422);
      expect(
        (await confirm(who, '0'.repeat(8) + '-0000-0000-0000-' + '0'.repeat(12), 'abc')).status,
      ).toBe(422);
    },
  );

  it('la même clé d’idempotence rejoue la réponse sans second envoi', async () => {
    const who = await customerWithPhone(w.ops.a, freshPhone());
    const phone = freshPhone();
    const key = randomUUID();
    const first = await post(app, '/me/phone-change', who.headers, { phone }, key);
    const again = await post(app, '/me/phone-change', who.headers, { phone }, key);
    expect(again.body).toEqual(first.body);
    expect(sender.count(phone)).toBe(1);
  });

  it(
    'le cœur vérifie le compte lui-même : vérification et consommation d’un autre compte ' +
      'refusées',
    async () => {
      const s = await started();
      const auth = app.get(CustomerAuthService, { strict: false });
      const tx = app.get(TenantTx, { strict: false });
      const base = {
        otpRequestId: `otp_${s.id}`,
        expectedPhone: s.phone,
        purpose: 'PHONE_CHANGE' as const,
      };
      const other = randomUUID();
      await expect(
        auth.verifyChallengeOnly({ ...base, code: s.code, operatorId: w.ops.a, subjectId: other }),
      ).rejects.toMatchObject({ code: 'OTP_INVALID' });
      await expect(
        auth.verifyChallengeOnly({ ...base, code: s.code, operatorId: w.ops.a }),
      ).rejects.toMatchObject({ code: 'OTP_INVALID' });
      await expect(
        tx.run(w.ops.a, (client) =>
          auth.consumeChallenge(client, { ...base, operatorId: w.ops.a, subjectId: other }),
        ),
      ).rejects.toMatchObject({ code: 'OTP_INVALID' });
      expect(await challenge(s.id)).toMatchObject({ attempts: 0, consumed: false });
      await auth.verifyChallengeOnly({
        ...base,
        code: s.code,
        operatorId: w.ops.a,
        subjectId: s.who.customerId,
      });
    },
  );

  it('les constantes de la connexion sont inchangées (E2)', () => {
    expect([OTP_TTL_SECONDS, OTP_PHONE_MAX, OTP_PHONE_WINDOW_MINUTES, OTP_MAX_ATTEMPTS]).toEqual([
      300, 3, 15, 5,
    ]);
    expect(OTP_BLOCK_MINUTES).toBe(30);
  });
});
