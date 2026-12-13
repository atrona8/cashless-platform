// Portée de l'anneau des photos (OP-N326, ADR-354 ; revue post-fusion de K, M2) : écart accepté pour le seul processus
// public. Ce test échoue si un autre processus reçoit l'anneau, par la configuration commune ou par le module.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from '../../../../src/config/config';
import { DEVICE_PRODUCTION } from '../../../support/tls';

const SRC = join(__dirname, '../../../../src');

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

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? sources(join(dir, e.name))
      : e.name.endsWith('.ts')
        ? [join(dir, e.name)]
        : [],
  );

describe('anneau des photos : processus public seul', () => {
  it('la configuration commune ne lit ni n’exige PROFILE_KEYRING en production', () => {
    const {
      PROFILE_KEYRING: _k,
      PROFILE_ACTIVE_KID: _a,
      ...env
    } = PRODUCTION as Record<string, string>;
    const config = loadConfig(env) as unknown as Record<string, unknown>;
    expect(config).not.toHaveProperty('profileKeyring');
    expect(config).not.toHaveProperty('profileActiveKid');
    expect(JSON.stringify(Object.keys(config))).not.toMatch(/profile(Keyring|ActiveKid)/);
  });

  it('seul le coffre appelle profileKeyringSettings, seul AppModule importe ProfileVaultModule', () => {
    const callers = sources(SRC).filter(
      (f) =>
        !f.endsWith(join('config', 'config.ts')) &&
        /profileKeyringSettings\s*\(/.test(readFileSync(f, 'utf8')),
    );
    expect(callers.map((f) => f.slice(SRC.length + 1))).toEqual([
      join('profile', 'vault', 'profile-photo-vault.ts'),
    ]);
    const importers = sources(SRC).filter(
      (f) =>
        !f.endsWith('profile-photo-vault.ts') &&
        /import \{[^}]*\bProfileVaultModule\b[^}]*\} from/.test(readFileSync(f, 'utf8')),
    );
    expect(importers.map((f) => f.slice(SRC.length + 1))).toEqual(['app.module.ts']);
  });

  it('AppModule n’est monté que par le processus public', () => {
    const processes = readdirSync(join(SRC, 'processes')).filter((f) => f.endsWith('.ts'));
    const mounting = processes.filter((f) =>
      /import \{[^}]*\bAppModule\b[^}]*\} from/.test(
        readFileSync(join(SRC, 'processes', f), 'utf8'),
      ),
    );
    expect(mounting).toEqual(['public.module.ts']);
    const others = sources(SRC).filter(
      (f) =>
        !f.includes(`${join('src', 'processes')}`) &&
        /import \{[^}]*\bAppModule\b[^}]*\} from/.test(readFileSync(f, 'utf8')),
    );
    expect(others).toEqual([]);
  });
});
