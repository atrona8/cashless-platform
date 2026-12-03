// Intégration (mission 9a, WP03) : `verifyChallenge` du service d'authentification des festivaliers. Le code est
// vérifié et consommé SANS jeton ni compte ; l'usage, le numéro et le prestataire sont liés. L'usage « titulaire d'un
// remboursement » (`issueChallenge`) est retiré (mission B, ADR-302) : seule la connexion reste.
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { CustomerAuthService } from '../../../src/customer-auth/customer-auth.service';
import { OTP_SENDER } from '../../../src/customer-auth/otp-sender';
import { createTestApp } from '../../support/app';
import { createPublicCode, freshPhone, requestOtp } from '../../support/customer-auth';
import { createMediaWorld, ownerRows as rows, type MediaWorld } from '../../support/media-fixtures';
import { RecordingSender, wrongCode } from '../../support/otp-fixtures';

describe('verifyChallenge', () => {
  let w: MediaWorld;
  let app: INestApplication;
  let auth: CustomerAuthService;
  const sender = new RecordingSender();
  let codeA: string;
  let codeB: string;

  beforeAll(async () => {
    w = await createMediaWorld();
    codeA = await createPublicCode(w.ops.a);
    codeB = await createPublicCode(w.ops.b);
    app = await createTestApp({
      identity: w.idp,
      trustProxyHops: 1,
      overrides: [{ provide: OTP_SENDER, useValue: sender }],
    });
    auth = app.get(CustomerAuthService, { strict: false });
  });
  afterAll(async () => {
    await app.close();
  });

  const login = async (phone = freshPhone(), operatorCode = codeA) => {
    const res = await requestOtp(app, { phone, operator_code: operatorCode });
    expect(res.status).toBe(202);
    return { phone, id: res.body.otp_request_id as string, code: sender.lastCode(phone) };
  };
  const verifyLogin = (c: { id: string; code: string; phone: string }, extra = {}) =>
    auth.verifyChallenge({
      otpRequestId: c.id,
      code: c.code,
      expectedPhone: c.phone,
      purpose: 'LOGIN',
      ...extra,
    });
  const state = async (id: string) =>
    (
      await rows<{ attempts: number; consumed_at: Date | null; invalidated_at: Date | null }>(
        'SELECT attempts, consumed_at, invalidated_at FROM otp_challenge WHERE id = $1',
        [id.slice(4)],
      )
    )[0]!;
  const invalid = { code: 'OTP_INVALID', status: 422 };

  it('bon code : consommé, aucun jeton, aucun compte créé', async () => {
    // Comptes limités au prestataire du test : les suites parallèles en créent pour les leurs (CI).
    const counts = () =>
      rows<{ n: number }>(
        `SELECT (SELECT count(*) FROM customer_identity WHERE operator_id = $1)::int AS n,
                (SELECT count(*) FROM customer_refresh_token WHERE operator_id = $1)::int AS t,
                (SELECT count(*) FROM party WHERE operator_id = $1)::int AS p`,
        [w.ops.a],
      );
    const before = await counts();
    const c = await login();
    await expect(verifyLogin(c)).resolves.toBeUndefined();
    expect((await state(c.id)).consumed_at).not.toBeNull();
    const after = await counts();
    expect(after).toEqual(before);
    await expect(verifyLogin(c)).rejects.toMatchObject(invalid); // rejeu
  });

  it('mauvais code : essai compté malgré l’erreur ; 5e essai : 429 et blocage', async () => {
    const c = await login();
    for (let i = 1; i <= 2; i += 1) {
      await expect(verifyLogin({ ...c, code: wrongCode(c.code) })).rejects.toMatchObject(invalid);
      expect((await state(c.id)).attempts).toBe(i);
    }
    for (let i = 0; i < 2; i += 1)
      await expect(verifyLogin({ ...c, code: wrongCode(c.code) })).rejects.toMatchObject(invalid);
    await expect(verifyLogin({ ...c, code: wrongCode(c.code) })).rejects.toMatchObject({
      code: 'OTP_RATE_LIMITED',
      status: 429,
      headers: { 'Retry-After': expect.any(String) },
    });
    const block = await rows(
      'SELECT 1 FROM otp_phone_block WHERE operator_id = $1 AND phone = $2 AND blocked_until > now()',
      [w.ops.a, c.phone],
    );
    expect(block).toHaveLength(1);
    expect((await state(c.id)).invalidated_at).not.toBeNull();
    // Le bon code ne passe plus : numéro bloqué.
    await expect(verifyLogin(c)).rejects.toMatchObject({ code: 'OTP_RATE_LIMITED' });
  });

  it('numéro, usage, prestataire ou format qui ne correspondent pas : 422 sans essai compté', async () => {
    const c = await login();
    await expect(verifyLogin(c, { expectedPhone: freshPhone() })).rejects.toMatchObject(invalid);
    // Usage différent de la connexion : refusé sans essai compté (liaison de l'usage).
    await expect(verifyLogin(c, { purpose: 'AUTRE_USAGE' as never })).rejects.toMatchObject(
      invalid,
    );
    await expect(verifyLogin(c, { operatorId: w.ops.b })).rejects.toMatchObject(invalid);
    await expect(verifyLogin({ ...c, id: 'abc' })).rejects.toMatchObject(invalid);
    await expect(verifyLogin({ ...c, id: `otp_${randomUUID()}` })).rejects.toMatchObject(invalid);
    const s = await state(c.id);
    expect(s.attempts).toBe(0);
    expect(s.consumed_at).toBeNull();
    await expect(verifyLogin(c, { operatorId: w.ops.a })).resolves.toBeUndefined();
  });

  it('un seul code vivant par numéro : une nouvelle demande remplace la précédente', async () => {
    const phone = freshPhone();
    const l1 = await login(phone);
    expect((await state(l1.id)).invalidated_at).toBeNull();
    const l2 = await login(phone);
    expect((await state(l1.id)).invalidated_at).not.toBeNull();
    expect((await state(l2.id)).invalidated_at).toBeNull();
    await expect(verifyLogin(l1)).rejects.toMatchObject(invalid);
    await expect(verifyLogin(l2)).resolves.toBeUndefined();
  });

  it('quota par numéro commun : 3 demandes par 15 min, la 4e est refusée (429)', async () => {
    const phone = freshPhone();
    for (let i = 0; i < 3; i += 1) await login(phone);
    const res = await requestOtp(app, { phone, operator_code: codeA });
    expect(res.status).toBe(429);
  });

  it('connexion d’un autre prestataire : le numéro reste isolé', async () => {
    const phone = freshPhone();
    const l = await login(phone, codeB);
    await expect(verifyLogin(l, { operatorId: w.ops.a })).rejects.toMatchObject(invalid);
    await expect(verifyLogin(l, { operatorId: w.ops.b })).resolves.toBeUndefined();
  });

  it('aucun code en clair dans la base', async () => {
    const c = await login();
    const stored = await rows<{ code_hash: Buffer }>(
      'SELECT code_hash FROM otp_challenge WHERE id = $1',
      [c.id.slice(4)],
    );
    expect(stored[0]!.code_hash.toString('utf8')).not.toContain(c.code);
  });
});
