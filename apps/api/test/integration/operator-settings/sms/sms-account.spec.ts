// Compte SMS par prestataire (mission 14m, WP06 ; PLT-09, ADR-336), avec le FAUX envoi (aucun réseau) : lecture sans
// secret, écriture (secret scellé, conservé si absent, tout changement désactive), activation (essai réussi exigé),
// essai (destinataire = la personne connectée, échec = 200 sans texte serveur, 6e essai = 429 tenu en base),
// secret jamais retrouvé (réponse, audit, journaux, idempotence rejouée), rôles, réauthentification.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { FakeSmsSender } from '../../../../src/operator-settings/sms/fake-sms-sender';
import { SMS_SENDER } from '../../../../src/operator-settings/sms/sms-sender.port';
import { maskPhone } from '../../../../src/operator-settings/sms/sms-account.dto';
import { createTestApp } from '../../../support/app';
import { contractViolations } from '../../../support/contract-schema';
import { withOwner } from '../../../support/db';
import type { TestPerson } from '../../../support/fake-idp';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../../support/media-fixtures';

jest.setTimeout(300_000);

const SECRET = 'Cle-SMS-Tres-Unique-7373';
const SECRET_2 = 'Autre-Cle-SMS-Unique-8484';
const PHONE = '+221771234512';
const BODY = { provider: 'FAKE_A', sender_id: 'CASHLESS' };
const nowS = () => Math.floor(Date.now() / 1000);

interface SmsRow {
  secret_sealed: string | null;
  config_version: number;
  active: boolean;
  last_test_config_version: number | null;
  recent: number;
}

describe('compte SMS du prestataire (PLT-09)', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let fake: FakeSmsSender;
  const platform = () => w.platformAdmin;
  const bearer = (p: TestPerson) => ({ Authorization: `Bearer ${p.token}` });
  const url = (operator: string, tail = '') => `/v1/operators/${operator}/sms-account${tail}`;
  const get = (operator: string, p: TestPerson = platform()) =>
    request(app.getHttpServer()).get(url(operator)).set(bearer(p));
  const put = (operator: string, body: unknown, p: TestPerson = platform(), key = randomUUID()) =>
    request(app.getHttpServer())
      .put(url(operator))
      .set({ ...bearer(p), 'Idempotency-Key': key })
      .send(body as object);
  const state = (operator: string, active: boolean, p: TestPerson = platform()) =>
    request(app.getHttpServer())
      .put(url(operator, '/state'))
      .set({ ...bearer(p), 'Idempotency-Key': randomUUID() })
      .send({ active });
  const sendTest = (operator: string, p: TestPerson = platform(), key = randomUUID()) =>
    request(app.getHttpServer())
      .post(url(operator, '/test'))
      .set({ ...bearer(p), 'Idempotency-Key': key });
  const row = async (operator: string): Promise<SmsRow | undefined> =>
    (
      await ownerRows<SmsRow>(
        `SELECT secret_sealed, config_version, active, last_test_config_version,
                cardinality(recent_test_at) AS recent
           FROM operator_sms_account WHERE operator_id = $1`,
        [operator],
      )
    )[0];

  beforeAll(async () => {
    w = await createMediaWorld();
    fake = new FakeSmsSender();
    await withOwner(async (db) => {
      await db.query(`UPDATE app_user SET phone = $2 WHERE id = $1`, [platform().userId, PHONE]);
    });
    app = await createTestApp({
      identity: w.idp,
      overrides: [{ provide: SMS_SENDER, useValue: fake }],
    });
  });
  afterAll(async () => {
    await app?.close();
  });

  it('rien de réglé : 200 configured false, conforme au contrat ; prestataire inconnu : 404', async () => {
    const res = await get(w.ops.a);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ configured: false, provider: null, secret_set: false });
    expect(contractViolations('OperatorSmsAccount', res.body)).toEqual([]);
    expect((await get(randomUUID())).status).toBe(404);
  });

  it('PUT sans secret : créé, désactivé, aucun secret ; activer sans secret : 409 SMS_SECRET_MISSING', async () => {
    const res = await put(w.ops.a, BODY);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ configured: true, secret_set: false, active: false });
    expect(contractViolations('OperatorSmsAccount', res.body)).toEqual([]);
    const activate = await state(w.ops.a, true);
    expect(activate.status).toBe(409);
    expect(JSON.stringify(activate.body)).toContain('SMS_SECRET_MISSING');
    const noSecretTest = await sendTest(w.ops.a);
    expect(noSecretTest.status).toBe(409);
    expect(JSON.stringify(noSecretTest.body)).toContain('SMS_SECRET_MISSING');
    expect(fake.sent).toHaveLength(0);
  });

  it('PUT avec secret : scellé en base (aucun clair), jamais rendu, audité sans valeur, rejeu sans secret', async () => {
    const key = randomUUID();
    const res = await put(w.ops.a, { ...BODY, secret: SECRET }, platform(), key);
    expect(res.status).toBe(200);
    expect(res.body.secret_set).toBe(true);
    expect(res.text).not.toContain(SECRET);
    const stored = await row(w.ops.a);
    expect(stored?.secret_sealed?.startsWith('enc:v1:')).toBe(true);
    expect(stored?.secret_sealed).not.toContain(SECRET);
    expect(stored?.config_version).toBe(2);
    const replay = await put(w.ops.a, { ...BODY, secret: SECRET }, platform(), key);
    expect(replay.headers['idempotency-replayed']).toBe('true');
    expect(replay.text).not.toContain(SECRET);
    expect((await get(w.ops.a)).text).not.toContain(SECRET);
    const audits = await ownerRows<{ t: string }>(
      `SELECT a::text AS t FROM audit_log a WHERE action = 'OPERATOR_SMS_ACCOUNT_UPDATED' AND object_id = $1`,
      [w.ops.a],
    );
    expect(audits.length).toBeGreaterThanOrEqual(2);
    for (const a of audits) expect(a.t).not.toContain(SECRET);
    const keys = await ownerRows<{ t: string }>(`SELECT i::text AS t FROM api_idempotency i`);
    expect(keys.some((k) => k.t.includes(SECRET))).toBe(false);
  });

  it('PUT identique sans changement : version inchangée ; secret absent : secret conservé', async () => {
    const before = await row(w.ops.a);
    const same = await put(w.ops.a, BODY);
    expect(same.status).toBe(200);
    expect(same.body.secret_set).toBe(true);
    expect((await row(w.ops.a))?.config_version).toBe(before?.config_version);
    const changed = await put(w.ops.a, { ...BODY, sender_id: 'ACME' });
    expect(changed.body).toMatchObject({ sender_id: 'ACME', secret_set: true });
    const after = await row(w.ops.a);
    expect(after?.secret_sealed).toBe(before?.secret_sealed);
    expect(after?.config_version).toBe((before?.config_version ?? 0) + 1);
  });

  it('activer sans essai sur la version courante : 409 SMS_ACCOUNT_NOT_TESTED', async () => {
    const res = await state(w.ops.a, true);
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.body)).toContain('SMS_ACCOUNT_NOT_TESTED');
  });

  it('essai : destinataire = téléphone de l’appelant (corps ignoré), secret ouvert côté faux seulement, numéro masqué', async () => {
    const captured: string[] = [];
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation((...a: unknown[]) => void captured.push(String(a))),
    );
    const out = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation((c: unknown) => (captured.push(String(c)), true));
    let res: request.Response;
    try {
      res = await sendTest(w.ops.a).send({ to: '+221700000000' });
    } finally {
      for (const s of [...spies, out]) s.mockRestore();
    }
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      ok: true,
      failure_code: null,
      recipient_masked: maskPhone(PHONE),
    });
    expect(res.body.recipient_masked).not.toBe(PHONE);
    expect(contractViolations('OperatorSmsTestResult', res.body)).toEqual([]);
    expect(fake.sent).toHaveLength(1);
    expect(fake.sent[0]).toMatchObject({ to: PHONE, provider: 'FAKE_A', senderId: 'ACME' });
    expect(JSON.stringify(fake.sent)).not.toContain(SECRET);
    expect(res.text).not.toContain(SECRET);
    expect(captured.join('\n')).not.toContain(SECRET);
    expect(captured.join('\n')).not.toContain('+221700000000');
    expect(captured.join('\n')).not.toContain(PHONE);
    const audits = await ownerRows<{ t: string }>(
      `SELECT a::text AS t FROM audit_log a WHERE action = 'OPERATOR_SMS_TEST_SENT' AND object_id = $1`,
      [w.ops.a],
    );
    expect(audits).toHaveLength(1);
    expect(audits[0]!.t).not.toContain(SECRET);
    expect(audits[0]!.t).not.toContain(PHONE);
  });

  it('après essai réussi : activation possible ; tout changement désactive et exige un nouvel essai', async () => {
    const on = await state(w.ops.a, true);
    expect(on.status).toBe(200);
    expect(on.body.active).toBe(true);
    const changed = await put(w.ops.a, { ...BODY, sender_id: 'ACME2', secret: SECRET_2 });
    expect(changed.body.active).toBe(false);
    const again = await state(w.ops.a, true);
    expect(again.status).toBe(409);
    expect(JSON.stringify(again.body)).toContain('SMS_ACCOUNT_NOT_TESTED');
    expect((await sendTest(w.ops.a)).status).toBe(200);
    expect((await state(w.ops.a, true)).status).toBe(200);
    expect((await state(w.ops.a, false)).body.active).toBe(false);
    const audited = await ownerRows<{ action: string }>(
      `SELECT action FROM audit_log WHERE object_id = $1 AND action LIKE 'OPERATOR_SMS_ACCOUNT_%'`,
      [w.ops.a],
    );
    const actions = audited.map((a) => a.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        'OPERATOR_SMS_ACCOUNT_ACTIVATED',
        'OPERATOR_SMS_ACCOUNT_DEACTIVATED',
        'OPERATOR_SMS_ACCOUNT_UPDATED',
      ]),
    );
  });

  it('échec programmé : 200 ok false, code seul, dernier essai enregistré, compte non activable', async () => {
    fake.failWith = 'AUTH_FAILED';
    const res = await sendTest(w.ops.a);
    fake.failWith = null;
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: false, failure_code: 'AUTH_FAILED' });
    const read = await get(w.ops.a);
    expect(read.body).toMatchObject({ last_test_ok: false, last_test_failure_code: 'AUTH_FAILED' });
    const on = await state(w.ops.a, true);
    expect(on.status).toBe(409);
  });

  it('appelant sans téléphone : 409 RECIPIENT_MISSING, aucun envoi', async () => {
    await put(w.ops.b, { ...BODY, secret: SECRET });
    let noPhone!: TestPerson;
    await withOwner(async (db) => {
      noPhone = await w.idp.createPerson(db, {
        operatorId: null,
        roles: [{ role: 'PLATFORM_ADMIN', scopeType: 'PLATFORM' }],
      });
      await db.query(`UPDATE app_user SET phone = NULL WHERE id = $1`, [noPhone.userId]);
    });
    const before = fake.sent.length;
    const res = await sendTest(w.ops.b, noPhone);
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.body)).toContain('RECIPIENT_MISSING');
    expect(fake.sent).toHaveLength(before);
  });

  it('6e essai en 10 minutes : 429 RATE_LIMITED, tenu en base (essais déjà posés comptent), aucun envoi de plus', async () => {
    const before = fake.sent.length;
    for (let i = 0; i < 5; i += 1) expect((await sendTest(w.ops.b)).status).toBe(200);
    const limited = await sendTest(w.ops.b);
    expect(limited.status).toBe(429);
    expect(JSON.stringify(limited.body)).toContain('RATE_LIMITED');
    expect(Number(limited.headers['retry-after'])).toBeGreaterThanOrEqual(1);
    expect(fake.sent).toHaveLength(before + 5);
    expect((await row(w.ops.b))?.recent).toBe(5);
    // La base refuse d'effacer un essai de la fenêtre (CL077) : la limite ne dépend pas de l'API.
    await expect(
      withOwner((db) =>
        db.query(`UPDATE operator_sms_account SET recent_test_at = '{}' WHERE operator_id = $1`, [
          w.ops.b,
        ]),
      ),
    ).rejects.toMatchObject({ code: 'CL077' });
  });

  it('corps invalide : 422 sans écho du secret ; fournisseur ou URL hors liste, champ inconnu refusés', async () => {
    for (const body of [
      { provider: 'AUTRE', sender_id: 'CASHLESS' },
      { ...BODY, sender_id: 'trop long pour un sender' },
      { ...BODY, url: 'http://127.0.0.1/' },
      { ...BODY, secret: '' },
    ]) {
      const res = await put(w.ops.a, body);
      expect(res.status).toBe(422);
      expect(res.text).not.toContain('127.0.0.1');
    }
    const long = await put(w.ops.a, { ...BODY, secret: 'x'.repeat(513) });
    expect(long.status).toBe(422);
    expect(long.text).not.toContain('xxxxxxxxxx');
  });

  it('rôles : tout autre rôle 403 ; sans réauthentification 401 REAUTH_REQUIRED sans effet', async () => {
    for (const p of [w.operatorAdminA, w.organizerAdminA]) {
      expect((await get(w.ops.a, p)).status).toBe(403);
      expect((await put(w.ops.a, BODY, p)).status).toBe(403);
      expect((await state(w.ops.a, false, p)).status).toBe(403);
      expect((await sendTest(w.ops.a, p)).status).toBe(403);
    }
    const stale = await w.idp.accessToken(platform().subject, { auth_time: nowS() - 3600 });
    const headers = { Authorization: `Bearer ${stale}`, 'Idempotency-Key': randomUUID() };
    const before = await row(w.ops.a);
    const sentBefore = fake.sent.length;
    const writes = [
      () =>
        request(app.getHttpServer())
          .put(url(w.ops.a))
          .set(headers)
          .send({ ...BODY, secret: SECRET }),
      () =>
        request(app.getHttpServer())
          .put(url(w.ops.a, '/state'))
          .set({ ...headers, 'Idempotency-Key': randomUUID() })
          .send({ active: false }),
      () =>
        request(app.getHttpServer())
          .post(url(w.ops.a, '/test'))
          .set({ ...headers, 'Idempotency-Key': randomUUID() }),
    ];
    for (const send of writes) {
      const res = await send();
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('REAUTH_REQUIRED');
    }
    expect(await row(w.ops.a)).toEqual(before);
    expect(fake.sent).toHaveLength(sentBefore);
  });
});
