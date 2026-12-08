// `GET /platform/identity-settings` (`getPlatformIdentitySettings`, mission 14h WP04 ; FR-010) : liste fermée,
// aucun secret, réservé à `PLATFORM_ADMIN`.
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/app';
import { contractViolations } from '../../support/contract-schema';
import { createMediaWorld, type MediaWorld } from '../../support/media-fixtures';

jest.setTimeout(300_000);

describe('GET /platform/identity-settings', () => {
  let w: MediaWorld;
  let app: INestApplication;
  const get = (token: string) =>
    request(app.getHttpServer())
      .get('/v1/platform/identity-settings')
      .set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    w = await createMediaWorld();
    app = await createTestApp({ identity: w.idp });
  });
  afterAll(async () => {
    await app?.close();
  });

  it('PLATFORM_ADMIN : exactement les clés du schéma', async () => {
    const res = await get(w.platformAdmin.token);
    expect(res.status).toBe(200);
    expect(contractViolations('PlatformIdentitySettings', res.body)).toEqual([]);
    expect(Object.keys(res.body).sort()).toEqual([
      'approval_token_max_seconds',
      'approval_token_single_use',
      'device_token_signer',
      'issuer',
      'per_operator_sms_account',
      'sms_providers',
      'vendor_pin_max_attempts',
    ]);
    expect(Object.keys(res.body.device_token_signer).sort()).toEqual(['key_id', 'provider']);
    expect(res.body.vendor_pin_max_attempts).toBe(5);
    expect(res.body.approval_token_max_seconds).toBe(300);
    expect(res.body.approval_token_single_use).toBe(true);
    expect(res.body.per_operator_sms_account).toBe(false);
    for (const provider of res.body.sms_providers) {
      expect(Object.keys(provider).sort()).toEqual(['fake', 'name']);
    }
  });

  it('aucune valeur ne ressemble à une clé ou à un secret', async () => {
    const res = await get(w.platformAdmin.token);
    const strings: string[] = [];
    const keys: string[] = [];
    const walk = (value: unknown): void => {
      if (typeof value === 'string') strings.push(value);
      else if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object')
        for (const [key, inner] of Object.entries(value)) {
          keys.push(key);
          walk(inner);
        }
    };
    walk(res.body);
    for (const s of strings) {
      expect(s).not.toContain('-----BEGIN');
      expect(s.length).toBeLessThanOrEqual(200);
    }
    for (const key of keys) {
      expect(key).not.toMatch(/secret|password|private|^d$/i);
    }
  });

  it('OPERATOR_ADMIN et autres rôles : 403', async () => {
    for (const who of [w.operatorAdminA, w.organizerAdminA, w.supervisorA, w.cashierA]) {
      expect((await get(who.token)).status).toBe(403);
    }
  });

  it('sans jeton : 401', async () => {
    expect((await request(app.getHttpServer()).get('/v1/platform/identity-settings')).status).toBe(
      401,
    );
  });
});
