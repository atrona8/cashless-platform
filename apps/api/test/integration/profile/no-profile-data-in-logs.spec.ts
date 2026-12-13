// Intégration (mission K, WP09 ; NFR-001, NFR-003, T043) : aucune donnée du profil (date de
// naissance, ville, quartier, octets de la photo, numéro) n'atteint les journaux pendant un
// parcours complet : PUT du profil, dépôt de photo, lecture par le support, refus 422, changement
// de numéro. Le journal est celui de l'application (une ligne JSON par requête, `process.stdout`)
// plus le `Logger` de Nest. Contrôle positif : le journal capturé contient bien l'`X-Request-Id` de
// chaque requête du parcours ; sinon le test passerait à vide.
import { randomUUID } from 'node:crypto';
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { RecordingSender } from '../../support/otp-fixtures';
import { freshPhone } from '../../support/customer-auth';
import { withOwner } from '../../support/db';
import type { TestCustomer } from '../../support/fake-customer';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, type MediaWorld } from '../../support/media-fixtures';
import { phoneApp } from './phone/phone-fixtures';
import { createProfileCustomer, newKey, photoBody, PNG_1X1 } from './profile-fixtures';

jest.setTimeout(120_000);

const BIRTH = '1971-03-09';
const CITY = 'VilleMarqueeKX7';
const DISTRICT = 'QuartierMarqueKX7';

describe('aucune donnée du profil dans les journaux (parcours complet)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let sender: RecordingSender;
  let customer: TestCustomer & { phone: string };
  let admin: TestPerson;
  const requestIds: string[] = [];

  /** Requête portant un `X-Request-Id` connu (contrôle positif). */
  const call = (
    method: 'get' | 'put' | 'post',
    path: string,
    headers: Record<string, string>,
    body?: unknown,
  ) => {
    const id = randomUUID();
    requestIds.push(id);
    let req = request(app.getHttpServer())
      [method](`/v1${path}`)
      .set(headers)
      .set('X-Request-Id', id);
    if (method !== 'get') req = req.set('Idempotency-Key', newKey());
    return method === 'get' ? req : req.send((body ?? {}) as object);
  };

  beforeAll(async () => {
    w = await createMediaWorld();
    await withOwner(async (db) => {
      customer = await createProfileCustomer(db, w.ops.a);
    });
    admin = w.operatorAdminA;
    ({ app, sender } = await phoneApp(w));
  });
  afterAll(async () => {
    await app.close();
  });

  it('le journal du parcours contient les X-Request-Id mais aucune valeur du profil', async () => {
    const spies = (['log', 'warn', 'error', 'debug', 'verbose'] as const).map((m) =>
      jest.spyOn(Logger.prototype, m),
    );
    const out = jest.spyOn(process.stdout, 'write');
    const err = jest.spyOn(process.stderr, 'write');
    const newPhone = freshPhone();
    const photo = photoBody(PNG_1X1);
    const statuses: number[] = [];
    let logged = '';
    try {
      const as = customer.headers;
      statuses.push(
        (
          await call('put', '/me/profile', as, {
            birth_date: BIRTH,
            sex: 'FEMALE',
            city: CITY,
            district: DISTRICT,
          })
        ).status,
        (await call('put', '/me/profile/photo', as, photo)).status,
        (await call('get', `/customers/${customer.customerId}/profile`, bearer(admin))).status,
        (await call('get', `/customers/${customer.customerId}/profile/photo`, bearer(admin)))
          .status,
        // Refus 422 : date de naissance dans le futur (la valeur refusée ne doit pas être
        // journalisée non plus).
        (
          await call('put', '/me/profile', as, {
            birth_date: '2999-01-01',
            sex: 'MALE',
            city: CITY,
          })
        ).status,
      );
      const asked = await call('post', '/me/phone-change', as, { phone: newPhone, channel: 'SMS' });
      statuses.push(asked.status);
      statuses.push(
        (
          await call('post', '/me/phone-change/confirm', as, {
            challenge_id: asked.body.challenge_id,
            code: sender.lastCode(newPhone),
          })
        ).status,
      );
    } finally {
      logged = [
        ...spies.flatMap((s) => s.mock.calls.map((a) => JSON.stringify(a))),
        ...out.mock.calls.map((a) => String(a[0])),
        ...err.mock.calls.map((a) => String(a[0])),
      ].join('\n');
      spies.forEach((s) => s.mockRestore());
      out.mockRestore();
      err.mockRestore();
    }
    // Le parcours a réellement eu lieu (sinon l'absence de fuite ne prouverait rien).
    expect(statuses).toEqual([204, 204, 200, 200, 422, 202, 204]);
    // Contrôle positif : le journal contient chaque requête du parcours.
    for (const id of requestIds) expect(logged).toContain(id);
    for (const secret of [
      BIRTH,
      '2999-01-01',
      CITY,
      DISTRICT,
      photo.data_base64.slice(20, 60),
      newPhone,
      newPhone.replace(/^\+/, ''),
      customer.phone,
      customer.phone.replace(/^\+/, ''),
    ])
      expect(logged).not.toContain(secret);
  });
});

const bearer = (person: TestPerson): Record<string, string> => ({
  Authorization: `Bearer ${person.token}`,
});
