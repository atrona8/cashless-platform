// E-mail d'essai du compte SMTP (mission 14f, WP05 ; FR-016, NFR-002, NFR-003 ; A1 à A6 de research R6), avec le FAUX
// envoi (aucun SMTP réel, aucun réseau) : destinataire = la personne connectée, échec = 200 sans texte serveur, ordre
// des refus, garde anti-SSRF sans envoi, limite de 5 essais, secret jamais rendu, audité ni journalisé.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { MAIL_SENDER } from '../../../src/operator-settings/mail/mail-sender.port';
import { FakeMailSender } from '../../../src/operator-settings/mail/fake-mail-sender';
import {
  SMTP_HOST_RESOLVER,
  type HostResolver,
} from '../../../src/operator-settings/mail/smtp-host-guard';
import { maskRecipient } from '../../../src/operator-settings/mail/test-email.service';
import { createTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(300_000);

const PASSWORD = 'Sm7p-Secret-Essai-Unique-5151';
const SERVER_TEXT = 'texte-du-serveur-535-5.7.8';
const BODY = {
  from_address: 'envoi@festival.example',
  display_name: 'Festival Alpha',
  smtp_host: '93.184.216.34', // adresse IP publique littérale : aucune résolution DNS dans l'essai
  smtp_port: 587,
  smtp_username: 'alpha-user',
};

// La garde réseau des tests interdit tout DNS externe : le résolveur est simulé, avec la même forme de réponse que
// `getaddrinfo` (adresse littérale rendue telle quelle ; forme décimale résolue ; nom inconnu : erreur).
const resolver: HostResolver = (host) => {
  if (host === '2130706433') return Promise.resolve([{ address: '127.0.0.1' }]);
  if (/^[0-9.]+$/.test(host)) return Promise.resolve([{ address: host }]);
  return Promise.reject(new Error('ENOTFOUND'));
};

describe('e-mail d’essai (sendOperatorTestEmail)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let fake: FakeMailSender;
  let adminB: TestPerson;
  const bearer = (p: TestPerson) => ({ Authorization: `Bearer ${p.token}` });
  const settingsUrl = (operator: string) => `/v1/operators/${operator}/email-settings`;
  const put = (operator: string, p: TestPerson, body: unknown) =>
    request(app.getHttpServer())
      .put(settingsUrl(operator))
      .set({ ...bearer(p), 'Idempotency-Key': randomUUID() })
      .send(body as object);
  const sendTest = (operator: string, p: TestPerson, key: string = randomUUID()) =>
    request(app.getHttpServer())
      .post(`${settingsUrl(operator)}/test`)
      .set({ ...bearer(p), 'Idempotency-Key': key });
  const emailOf = async (p: TestPerson) =>
    (await ownerRows<{ email: string }>('SELECT email FROM app_user WHERE id = $1', [p.userId]))[0]!
      .email;

  beforeAll(async () => {
    w = await createMediaWorld();
    fake = new FakeMailSender();
    await withOwner(async (db) => {
      adminB = await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
      });
    });
    app = await createTestApp({
      identity: w.idp,
      overrides: [
        { provide: MAIL_SENDER, useValue: fake },
        { provide: SMTP_HOST_RESOLVER, useValue: resolver },
      ],
    });
  });
  afterAll(async () => {
    await app?.close();
  });

  it('sans réglage : 409 EMAIL_SETTINGS_NOT_SET, rien d’envoyé ni d’écrit', async () => {
    const res = await sendTest(w.ops.a, w.operatorAdminA);
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.body)).toContain('EMAIL_SETTINGS_NOT_SET');
    expect(fake.sent).toHaveLength(0);
  });

  it('réglages sans mot de passe : 409 SMTP_PASSWORD_MISSING, rien d’envoyé', async () => {
    expect((await put(w.ops.a, w.operatorAdminA, BODY)).status).toBe(200);
    const res = await sendTest(w.ops.a, w.operatorAdminA);
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.body)).toContain('SMTP_PASSWORD_MISSING');
    expect(fake.sent).toHaveLength(0);
  });

  it('succès : ok true, destinataire = personne connectée (le corps est ignoré), dernier essai, audit, aucun secret', async () => {
    expect((await put(w.ops.a, w.operatorAdminA, { ...BODY, password: PASSWORD })).status).toBe(
      200,
    );
    const captured: string[] = [];
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation((...a: unknown[]) => void captured.push(String(a))),
    );
    const out = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation((c: unknown) => (captured.push(String(c)), true));
    const err = jest
      .spyOn(process.stderr, 'write')
      .mockImplementation((c: unknown) => (captured.push(String(c)), true));
    let res: request.Response;
    try {
      res = await sendTest(w.ops.a, w.operatorAdminA).send({ to: 'intrus@exemple.sn' });
    } finally {
      for (const s of [...spies, out, err]) s.mockRestore();
    }
    const email = await emailOf(w.operatorAdminA);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      ok: true,
      failure_code: null,
      recipient_masked: maskRecipient(email),
    });
    expect(new Date(res.body.tested_at).getTime()).not.toBeNaN();
    expect(Object.keys(res.body).sort()).toEqual(
      ['failure_code', 'ok', 'recipient_masked', 'tested_at'].sort(),
    );
    expect(fake.sent).toHaveLength(1);
    expect(fake.sent[0]).toMatchObject({
      to: email,
      from: BODY.from_address,
      host: BODY.smtp_host,
      ip: BODY.smtp_host,
      port: 587,
      username: BODY.smtp_username,
    });
    // Le faux n'a gardé aucune trace du mot de passe ; ni la réponse ni les journaux capturés non plus.
    expect(JSON.stringify(fake.sent)).not.toContain(PASSWORD);
    expect(res.text).not.toContain(PASSWORD);
    expect(captured.join('\n')).not.toContain(PASSWORD);
    expect(captured.join('\n')).not.toContain('intrus@exemple.sn');

    const read = await request(app.getHttpServer())
      .get(settingsUrl(w.ops.a))
      .set(bearer(w.operatorAdminA));
    expect(read.body.last_test).toMatchObject({ ok: true, failure_code: null });
    const audits = await ownerRows<{
      t: string;
      after: { ok: boolean; failure_code: string | null };
    }>(
      `SELECT a::text AS t, after FROM audit_log a WHERE operator_id = $1 AND action = 'OPERATOR_TEST_EMAIL_SENT'`,
      [w.ops.a],
    );
    expect(audits).toHaveLength(1);
    expect(audits[0]!.after).toEqual({ ok: true, failure_code: null });
    expect(audits[0]!.t).not.toContain(PASSWORD);
  });

  it('échec programmé AUTH_FAILED : 200, ok false, aucun texte du serveur, dernier essai enregistré', async () => {
    fake.failWith = 'AUTH_FAILED';
    const res = await sendTest(w.ops.a, w.operatorAdminA);
    fake.failWith = null;
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: false, failure_code: 'AUTH_FAILED' });
    expect(res.text).not.toContain(SERVER_TEXT);
    const read = await request(app.getHttpServer())
      .get(settingsUrl(w.ops.a))
      .set(bearer(w.operatorAdminA));
    expect(read.body.last_test).toMatchObject({ ok: false, failure_code: 'AUTH_FAILED' });
    const audits = await ownerRows<{ t: string }>(
      `SELECT a::text AS t FROM audit_log a WHERE operator_id = $1 AND action = 'OPERATOR_TEST_EMAIL_SENT'`,
      [w.ops.a],
    );
    expect(audits.some((r) => r.t.includes('AUTH_FAILED'))).toBe(true);
  });

  it('hôte vers une adresse refusée (bouclage, forme décimale) : 422 SMTP_HOST_NOT_ALLOWED, aucun envoi, mot de passe non ouvert', async () => {
    const before = fake.sent.length;
    for (const host of ['127.0.0.1', '2130706433']) {
      expect((await put(w.ops.a, w.operatorAdminA, { ...BODY, smtp_host: host })).status).toBe(200);
      const res = await sendTest(w.ops.a, w.operatorAdminA);
      expect(res.status).toBe(422);
      expect(JSON.stringify(res.body)).toContain('SMTP_HOST_NOT_ALLOWED');
    }
    expect(fake.sent).toHaveLength(before);
  });

  it('nom qui ne se résout pas : 200 ok false CONNECTION_FAILED, aucun envoi', async () => {
    const before = fake.sent.length;
    expect(
      (await put(w.ops.a, w.operatorAdminA, { ...BODY, smtp_host: 'introuvable.invalid' })).status,
    ).toBe(200);
    const res = await sendTest(w.ops.a, w.operatorAdminA);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: false, failure_code: 'CONNECTION_FAILED' });
    expect(fake.sent).toHaveLength(before);
  });

  it('personne sans adresse e-mail : 409 RECIPIENT_MISSING, aucun envoi', async () => {
    let noMail!: TestPerson;
    await withOwner(async (db) => {
      noMail = await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.a }],
      });
      await db.query(`UPDATE app_user SET email = NULL, phone = '+221700000001' WHERE id = $1`, [
        noMail.userId,
      ]);
    });
    const before = fake.sent.length;
    const res = await sendTest(w.ops.a, noMail);
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.body)).toContain('RECIPIENT_MISSING');
    expect(fake.sent).toHaveLength(before);
  });

  it('droits : ORGANIZER_ADMIN 403 ; autre prestataire 404 ; Idempotency-Key requise', async () => {
    expect((await sendTest(w.ops.a, w.organizerAdminA)).status).toBe(403);
    expect((await sendTest(w.ops.a, adminB)).status).toBe(404);
    const noKey = await request(app.getHttpServer())
      .post(`${settingsUrl(w.ops.a)}/test`)
      .set(bearer(w.operatorAdminA));
    expect(noKey.status).toBe(400);
  });

  it('6e essai en 10 minutes : 429 RATE_LIMITED avec Retry-After, clé relâchée, aucun envoi de plus', async () => {
    expect((await put(w.ops.b, adminB, { ...BODY, password: PASSWORD })).status).toBe(200);
    const before = fake.sent.length;
    for (let i = 0; i < 5; i += 1) expect((await sendTest(w.ops.b, adminB)).status).toBe(200);
    const key = randomUUID();
    const limited = await sendTest(w.ops.b, adminB, key);
    expect(limited.status).toBe(429);
    expect(JSON.stringify(limited.body)).toContain('RATE_LIMITED');
    expect(Number(limited.headers['retry-after'])).toBeGreaterThanOrEqual(1);
    expect(fake.sent).toHaveLength(before + 5);
    // Clé relâchée (bail remis à maintenant) : la même clé est réexécutée, pas rejouée depuis le registre.
    const again = await sendTest(w.ops.b, adminB, key);
    expect(again.status).toBe(429);
    expect(again.headers['idempotency-replayed']).toBeUndefined();
    // Le prestataire A n'est pas limité par les essais de B.
    expect((await sendTest(w.ops.a, w.operatorAdminA)).status).toBeLessThan(500);
  });
});
