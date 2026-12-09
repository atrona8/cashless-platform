// Garde de réauthentification récente CÔTÉ API (mission 14f, WP05 ; décision du porteur du 07/12/2026, NFR-003) sur
// `setOperatorEmailSettings` et `sendOperatorTestEmail` : `auth_time` du jeton d'accès vérifié (jamais un en-tête).
// Absent, non numérique, plus vieux que 300 s ou plus de 60 s dans le futur : 401 REAUTH_REQUIRED AVANT tout effet
// (aucune écriture, aucun envoi, aucune clé d'idempotence consommée, aucun essai décompté) ; récent : passe.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { FakeMailSender } from '../../../src/operator-settings/mail/fake-mail-sender';
import { MAIL_SENDER } from '../../../src/operator-settings/mail/mail-sender.port';
import { SMTP_HOST_RESOLVER } from '../../../src/operator-settings/mail/smtp-host-guard';
import { createTestApp } from '../../support/app';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(300_000);

const BODY = {
  from_address: 'envoi@festival.example',
  display_name: 'Festival Alpha',
  smtp_host: '93.184.216.34',
  smtp_port: 587,
  smtp_username: 'alpha-user',
  password: 'Sm7p-Secret-Reauth-Unique-3131',
};

describe('réauthentification récente côté API (REAUTH_REQUIRED)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let fake: FakeMailSender;
  const nowS = () => Math.floor(Date.now() / 1000);
  const tokenWith = (authTime: unknown) =>
    w.idp.accessToken(w.operatorAdminA.subject, { auth_time: authTime as number | undefined });
  const settingsUrl = `/v1/operators/`;
  const put = (token: string, key: string, extra: Record<string, string> = {}) =>
    request(app.getHttpServer())
      .put(`${settingsUrl}${w.ops.a}/email-settings`)
      .set({ Authorization: `Bearer ${token}`, 'Idempotency-Key': key, ...extra })
      .send(BODY);
  const sendTest = (token: string, key: string, extra: Record<string, string> = {}) =>
    request(app.getHttpServer())
      .post(`${settingsUrl}${w.ops.a}/email-settings/test`)
      .set({ Authorization: `Bearer ${token}`, 'Idempotency-Key': key, ...extra });
  const registered = async (key: string) =>
    (
      await ownerRows<{ t: string }>(
        `SELECT r::text AS t FROM api_idempotency r WHERE r::text LIKE $1`,
        [`%${key}%`],
      )
    ).length;
  const settingsRows = async () =>
    (
      await ownerRows<{ n: string }>(
        'SELECT count(*)::text AS n FROM operator_email_settings WHERE operator_id = $1',
        [w.ops.a],
      )
    )[0]!.n;

  beforeAll(async () => {
    w = await createMediaWorld();
    fake = new FakeMailSender();
    app = await createTestApp({
      identity: w.idp,
      overrides: [
        { provide: MAIL_SENDER, useValue: fake },
        {
          provide: SMTP_HOST_RESOLVER,
          useValue: (host: string) => Promise.resolve([{ address: host }]),
        },
      ],
    });
  });
  afterAll(async () => {
    await app?.close();
  });

  // `undefined` : revendication absente du jeton.
  const refusals: Array<[string, () => unknown]> = [
    ['sans auth_time', () => undefined],
    ['auth_time non numérique (texte)', () => String(nowS())],
    ['auth_time non numérique (objet)', () => ({ s: nowS() })],
    ['auth_time trop vieux (301 s)', () => nowS() - 301],
    ['auth_time très vieux (1 jour)', () => nowS() - 86_400],
    // +120 s et non +61 s : le jeton est signé avant la requête ; sur une CI lente, la seconde qui passe le ramenait
    // dans la tolérance de 60 s (200 au lieu de 401). La borne exacte (60 / 61 s) est testée à horloge fixe dans
    // test/unit/identity/recent-auth.guard.spec.ts.
    ['auth_time dans le futur (+120 s)', () => nowS() + 120],
    ['auth_time dans le futur (+1 jour)', () => nowS() + 86_400],
  ];

  it.each(refusals)(
    'PUT %s : 401 REAUTH_REQUIRED, rien d’écrit, clé non consommée',
    async (_n, authTime) => {
      const key = randomUUID();
      const res = await put(await tokenWith(authTime()), key);
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('REAUTH_REQUIRED');
      expect(res.text).not.toContain(BODY.password);
      expect(await settingsRows()).toBe('0');
      expect(await registered(key)).toBe(0);
      const audits = await ownerRows<{ n: string }>(
        `SELECT count(*)::text AS n FROM audit_log WHERE operator_id = $1 AND action = 'OPERATOR_EMAIL_SETTINGS_UPDATED'`,
        [w.ops.a],
      );
      expect(audits[0]!.n).toBe('0');
    },
  );

  it.each(refusals)(
    'POST essai %s : 401 REAUTH_REQUIRED, aucun envoi, clé non consommée',
    async (_n, authTime) => {
      const key = randomUUID();
      const res = await sendTest(await tokenWith(authTime()), key);
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('REAUTH_REQUIRED');
      expect(fake.sent).toHaveLength(0);
      expect(await registered(key)).toBe(0);
    },
  );

  it('un en-tête ne remplace jamais la revendication : jeton périmé + en-têtes « récents » : 401', async () => {
    const stale = await tokenWith(nowS() - 3600);
    const fresh = String(nowS());
    const headers = { 'X-Auth-Time': fresh, 'Auth-Time': fresh, 'X-Reauth': 'true' };
    expect((await put(stale, randomUUID(), headers)).status).toBe(401);
    expect((await sendTest(stale, randomUUID(), headers)).status).toBe(401);
  });

  it('refus avant le rôle : un administrateur d’organisateur au jeton périmé reçoit aussi 401 (aucune fuite d’existence)', async () => {
    const stale = await w.idp.accessToken(w.organizerAdminA.subject, { auth_time: nowS() - 3600 });
    expect((await put(stale, randomUUID())).status).toBe(401);
    // Jeton récent : le contrôle de rôle reprend la main (403).
    const fresh = await w.idp.accessToken(w.organizerAdminA.subject, { auth_time: nowS() });
    expect((await put(fresh, randomUUID())).status).toBe(403);
  });

  it('récent (borne comprise) : la requête passe ; la clé refusée plus tôt est réexécutée, pas rejouée', async () => {
    const key = randomUUID();
    const refused = await put(await tokenWith(nowS() - 3600), key);
    expect(refused.status).toBe(401);
    const same = await put(await tokenWith(nowS()), key);
    expect(same.status).toBe(200);
    expect(same.headers['idempotency-replayed']).toBeUndefined();
    for (const authTime of [nowS() - 290, nowS() + 30]) {
      const ok = await put(await tokenWith(authTime), randomUUID());
      expect(ok.status).toBe(200);
    }
    expect(await registered(key)).toBe(1);
  });

  it('essai : les 401 n’ont pas décompté la limite de 5 ; récent, l’envoi part', async () => {
    // 14 refus ci-dessus (7 PUT + 7 essais) + ceux-ci : si un 401 décomptait, la limite de 5 serait déjà atteinte.
    for (let i = 0; i < 5; i += 1) {
      const res = await sendTest(await tokenWith(nowS()), randomUUID());
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
    }
    expect(fake.sent).toHaveLength(5);
    expect((await sendTest(await tokenWith(nowS()), randomUUID())).status).toBe(429);
  });
});
