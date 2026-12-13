// Anneau PROFILE_KEYRING (mission K, WP05 ; C-005, règle 2) : obligatoire en production, clé de test refusée.
// Lu par `profileKeyringSettings` (processus public seul), plus par `loadConfig` (revue post-fusion, M2).
import { profileKeyringSettings } from '../../../../src/config/config';
import { DEVICE_PRODUCTION } from '../../../support/tls';

const PRODUCTION = {
  NODE_ENV: 'production',
  DATABASE_URL_APP: 'postgres://cashless_app:secret@db.internal:5432/cashless',
  DATABASE_URL_PLATFORM: 'postgres://cashless_platform:secret@db.internal:5432/cashless',
  OIDC_ISSUER: 'https://id.cashless.example',
  OIDC_AUDIENCE: 'cashless-api',
  OIDC_APPROVAL_AUDIENCE: 'cashless-approval',
  OIDC_JWKS_URI: 'https://id.cashless.example/.well-known/jwks.json',
  CLAIM_CODE_HMAC_KEY: 'ab'.repeat(32),
  TAG_WRAPPING_KEY_REF: 'arn:aws:kms:eu-west-3:1:key/wrap',
  CLAIM_CODE_DOMAIN: 'pay.example.org',
  TRUST_PROXY_HOPS: '1',
  ...DEVICE_PRODUCTION,
};
const without = (name: string): NodeJS.ProcessEnv => {
  const { [name]: _removed, ...rest } = PRODUCTION as Record<string, string>;
  return rest;
};
const TEST_KEY_B64 = Buffer.from('cashless-profile-key-de-test-u-0', 'utf8').toString('base64');

describe('PROFILE_KEYRING', () => {
  it('production valide : anneau et kid actif lus', () => {
    const config = profileKeyringSettings(PRODUCTION);
    expect(config.profileActiveKid).toBe('k1');
    expect(config.profileKeyring.get('k1')?.length).toBe(32);
  });

  it('production sans PROFILE_KEYRING : refus de démarrer', () => {
    expect(() => profileKeyringSettings(without('PROFILE_KEYRING'))).toThrow(
      /PROFILE_KEYRING manquant/,
    );
  });

  it('production avec la clé de test : refus, sans reproduire la clé', () => {
    const env = { ...PRODUCTION, PROFILE_KEYRING: `k1:${TEST_KEY_B64}` };
    expect(() => profileKeyringSettings(env)).toThrow(/clé de test refusée/);
    try {
      profileKeyringSettings(env);
    } catch (error) {
      expect(String((error as Error).message)).not.toContain(TEST_KEY_B64);
    }
  });

  it('production sans PROFILE_ACTIVE_KID : refus', () => {
    expect(() => profileKeyringSettings(without('PROFILE_ACTIVE_KID'))).toThrow(
      /PROFILE_ACTIVE_KID manquant/,
    );
  });

  it('kid actif absent de l’anneau : refus', () => {
    expect(() => profileKeyringSettings({ ...PRODUCTION, PROFILE_ACTIVE_KID: 'k9' })).toThrow(
      /PROFILE_ACTIVE_KID : doit désigner/,
    );
  });

  it('clé de longueur ou de base64 invalide : refus sans reproduire la valeur', () => {
    for (const ring of ['k1:AAAA', 'k1:@@@@', 'sans-deux-points', 'bad kid:AAAA']) {
      const env = { ...PRODUCTION, PROFILE_KEYRING: ring };
      expect(() => profileKeyringSettings(env)).toThrow(/PROFILE_KEYRING : élément 1/);
      try {
        profileKeyringSettings(env);
      } catch (error) {
        expect((error as Error).message).not.toContain('AAAA');
      }
    }
  });

  it('kid en double : refus', () => {
    const key = Buffer.alloc(32, 0x0a).toString('base64');
    expect(() =>
      profileKeyringSettings({ ...PRODUCTION, PROFILE_KEYRING: `k1:${key},k1:${key}` }),
    ).toThrow(/kid en double/);
  });

  it('hors production sans variable : clé de test', () => {
    const config = profileKeyringSettings({ NODE_ENV: 'test' });
    expect(config.profileActiveKid).toBe('test');
    expect(config.profileKeyring.get('test')?.toString('base64')).toBe(TEST_KEY_B64);
  });
});
