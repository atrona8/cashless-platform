// Coffre du mot de passe SMTP (mission 14f, WP04 ; interfaces.md §4) : aller-retour, AAD liée au prestataire, kid
// inconnu, format, anneau de production, borne « aucun import de kms/ ».
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from '../../../src/config/config';
import { SmtpVault, SmtpVaultError } from '../../../src/operator-settings/smtp-vault';
import { DEVICE_PRODUCTION } from '../../support/tls';

const OP_A = '11111111-1111-4111-8111-111111111111';
const OP_B = '22222222-2222-4222-8222-222222222222';
const key = (byte: number) => Buffer.alloc(32, byte);
const vault = (ring: Record<string, Buffer>, active: string) =>
  new SmtpVault({ smtpKeyring: new Map(Object.entries(ring)), smtpActiveKid: active });
const codeOf = (fn: () => unknown): string | undefined => {
  try {
    fn();
  } catch (e) {
    return e instanceof SmtpVaultError ? e.code : `autre:${String(e)}`;
  }
  return undefined;
};

describe('coffre SMTP', () => {
  const v = vault({ k1: key(1) }, 'k1');

  it('aller-retour : le clair revient, l’enveloppe est `enc:v1:<kid>:` et ne contient pas le clair', () => {
    const sealed = v.sealSmtpPassword(OP_A, 'Mot-de-passe-très-secret');
    expect(sealed.startsWith('enc:v1:k1:')).toBe(true);
    expect(sealed).not.toContain('Mot-de-passe');
    const clear = v.openSmtpPassword(OP_A, sealed);
    expect(clear.toString('utf8')).toBe('Mot-de-passe-très-secret');
    clear.fill(0);
    expect(clear.every((b) => b === 0)).toBe(true);
  });

  it('IV aléatoire : deux scellés du même clair diffèrent', () => {
    expect(v.sealSmtpPassword(OP_A, 'x')).not.toBe(v.sealSmtpPassword(OP_A, 'x'));
  });

  it('AAD d’un autre prestataire : ouverture refusée', () => {
    const sealed = v.sealSmtpPassword(OP_A, 'secret');
    expect(codeOf(() => v.openSmtpPassword(OP_B, sealed))).toBe('SMTP_VAULT_OPEN_FAILED');
  });

  it('kid inconnu : refusé ; clé différente sous le même kid : refusée', () => {
    const sealed = v.sealSmtpPassword(OP_A, 'secret');
    expect(codeOf(() => vault({ k2: key(2) }, 'k2').openSmtpPassword(OP_A, sealed))).toBe(
      'SMTP_VAULT_UNKNOWN_KID',
    );
    expect(codeOf(() => vault({ k1: key(9) }, 'k1').openSmtpPassword(OP_A, sealed))).toBe(
      'SMTP_VAULT_OPEN_FAILED',
    );
  });

  it('rotation : une enveloppe ancienne s’ouvre, la nouvelle porte le kid actif', () => {
    const old = v.sealSmtpPassword(OP_A, 'secret');
    const rotated = vault({ k1: key(1), k2: key(2) }, 'k2');
    expect(rotated.openSmtpPassword(OP_A, old).toString('utf8')).toBe('secret');
    expect(rotated.sealSmtpPassword(OP_A, 'secret').startsWith('enc:v1:k2:')).toBe(true);
  });

  it('format : enveloppe altérée, tronquée ou sans préfixe refusée ; déjà scellé refusé', () => {
    const sealed = v.sealSmtpPassword(OP_A, 'secret');
    expect(codeOf(() => v.openSmtpPassword(OP_A, 'secret'))).toBe('SMTP_VAULT_BAD_FORMAT');
    expect(codeOf(() => v.openSmtpPassword(OP_A, 'enc:v1:k1:abc'))).toBe('SMTP_VAULT_BAD_FORMAT');
    expect(codeOf(() => v.openSmtpPassword(OP_A, 'enc:v1:k1'))).toBe('SMTP_VAULT_BAD_FORMAT');
    const flipped = sealed.slice(0, -2) + (sealed.endsWith('AA') ? 'BB' : 'AA');
    expect(codeOf(() => v.openSmtpPassword(OP_A, flipped))).toBe('SMTP_VAULT_OPEN_FAILED');
    expect(codeOf(() => v.sealSmtpPassword(OP_A, sealed))).toBe('SMTP_VAULT_ALREADY_SEALED');
  });

  it('anneau invalide : refusé ; ni le clair ni la clé ne figurent dans les erreurs ni dans JSON', () => {
    expect(codeOf(() => vault({ k1: Buffer.alloc(16) }, 'k1'))).toBe('SMTP_VAULT_CONFIG');
    expect(codeOf(() => vault({ k1: key(1) }, 'absent'))).toBe('SMTP_VAULT_CONFIG');
    expect(JSON.stringify(v)).toBe('"SmtpVault"');
    expect(String(v)).toBe('SmtpVault');
  });
});

// Environnement de production complet (même base que `test/unit/config.spec.ts`).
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

describe('configuration SMTP_KEYRING', () => {
  const ring = (value: string, active?: string) => ({
    ...PRODUCTION,
    SMTP_KEYRING: value,
    ...(active === undefined ? {} : { SMTP_ACTIVE_KID: active }),
  });
  const ok = (byte: number) => Buffer.alloc(32, byte).toString('base64');

  it('production : anneau lu, kid actif désigné', () => {
    const config = loadConfig(PRODUCTION);
    expect([...config.smtpKeyring.keys()]).toEqual(['k1']);
    expect(config.smtpActiveKid).toBe('k1');
    expect(config.mailSmtpReal).toBe(false);
    expect(loadConfig({ ...PRODUCTION, MAIL_SMTP_REAL: '1' }).mailSmtpReal).toBe(true);
  });

  it('production sans SMTP_KEYRING (absent ou vide) → refus au chargement', () => {
    const { SMTP_KEYRING: _omitted, ...without } = PRODUCTION;
    expect(() => loadConfig(without)).toThrow(/SMTP_KEYRING manquant/);
    expect(() => loadConfig({ ...PRODUCTION, SMTP_KEYRING: '' })).toThrow(/SMTP_KEYRING manquant/);
  });

  it('production : kid actif absent ou hors anneau, clé trop courte, clé de test → refus', () => {
    const { SMTP_ACTIVE_KID: _kid, ...noActive } = PRODUCTION;
    expect(() => loadConfig(noActive)).toThrow(/SMTP_ACTIVE_KID manquant/);
    expect(() => loadConfig(ring(`k1:${ok(1)}`, 'k9'))).toThrow(/doit désigner un kid/);
    expect(() => loadConfig(ring(`k1:${Buffer.alloc(16).toString('base64')}`, 'k1'))).toThrow(
      /32 octets/,
    );
    const testKey = loadConfig({ NODE_ENV: 'test' }).smtpKeyring.get('test')!.toString('base64');
    expect(() => loadConfig(ring(`k1:${testKey}`, 'k1'))).toThrow(
      'SMTP_KEYRING : clé de test refusée en production',
    );
  });

  it('hors production : sans anneau, clé de test et kid « test »', () => {
    const local = loadConfig({ NODE_ENV: 'test' });
    expect([...local.smtpKeyring.keys()]).toEqual(['test']);
    expect(local.smtpActiveKid).toBe('test');
  });
});

describe('borne : le coffre SMTP et les réglages du prestataire n’importent rien de kms/', () => {
  const dir = join(__dirname, '../../../src/operator-settings');
  const files = (d: string): string[] =>
    readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? files(join(d, e.name)) : e.name.endsWith('.ts') ? [join(d, e.name)] : [],
    );

  it('aucun fichier de operator-settings ne cite le dossier kms', () => {
    const offenders = files(dir).filter((f) =>
      /from\s+['"][^'"]*\/kms(\/|['"])|require\(['"][^'"]*\/kms/.test(readFileSync(f, 'utf8')),
    );
    expect(offenders).toEqual([]);
    expect(files(dir).some((f) => f.endsWith('smtp-vault.ts'))).toBe(true);
  });
});
