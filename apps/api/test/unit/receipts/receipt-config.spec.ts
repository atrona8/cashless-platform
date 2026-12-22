// Anneau RECEIPT_KEYRING (mission RS, WP07 ; C-004, règle 2) : obligatoire en production, clé de
// test refusée, kid actif désigné ; lu par le seul processus public (OP-N324), jamais par
// `loadConfig`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig, receiptKeyringSettings } from '../../../src/config/config';
import { DEVICE_PRODUCTION } from '../../support/tls';

const PRODUCTION: Record<string, string> = {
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
const TEST_KEY_B64 = Buffer.from('cashless-receipt-key-de-test-u-0', 'utf8').toString('base64');
const without = (name: string): Record<string, string> => {
  const { [name]: _omitted, ...rest } = PRODUCTION;
  return rest;
};

const SRC = join(__dirname, '../../../src');
const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? sources(join(dir, e.name))
      : e.name.endsWith('.ts')
        ? [join(dir, e.name)]
        : [],
  );

describe('RECEIPT_KEYRING', () => {
  it('production complète : acceptée', () => {
    const config = receiptKeyringSettings(PRODUCTION);
    expect(config.receiptActiveKid).toBe('k1');
    expect(config.receiptKeyring.get('k1')).toHaveLength(32);
  });

  it.each(['RECEIPT_KEYRING', 'RECEIPT_ACTIVE_KID'])(
    'production sans %s ou vide : refus de démarrer',
    (name) => {
      const message = new RegExp(`${name} manquant`);
      expect(() => receiptKeyringSettings(without(name))).toThrow(message);
      expect(() => receiptKeyringSettings({ ...PRODUCTION, [name]: '' })).toThrow(message);
    },
  );

  it('production avec la clé de test : refusée, sans la citer', () => {
    const env = { ...PRODUCTION, RECEIPT_KEYRING: `k1:${TEST_KEY_B64}` };
    expect(() => receiptKeyringSettings(env)).toThrow(/clé de test refusée/);
    expect(() => receiptKeyringSettings(env)).not.toThrow(new RegExp(TEST_KEY_B64.slice(0, 12)));
  });

  it('kid actif absent de l’anneau : refus', () => {
    expect(() => receiptKeyringSettings({ ...PRODUCTION, RECEIPT_ACTIVE_KID: 'absent' })).toThrow(
      /RECEIPT_ACTIVE_KID : doit désigner un kid/,
    );
  });

  it('clé de longueur ou de base64 invalide : refus sans reproduire la valeur', () => {
    const short = Buffer.alloc(31, 0x41).toString('base64');
    for (const ring of [`k1:${short}`, 'k1:@@@@', 'sans-deux-points', 'bad kid:QUFBQQ==']) {
      const env = { ...PRODUCTION, RECEIPT_KEYRING: ring };
      expect(() => receiptKeyringSettings(env)).toThrow(/RECEIPT_KEYRING : élément 1/);
      try {
        receiptKeyringSettings(env);
      } catch (error) {
        expect((error as Error).message).not.toContain(ring.slice(3));
      }
    }
  });

  it('kid en double : refus', () => {
    const key = Buffer.alloc(32, 0x0c).toString('base64');
    expect(() =>
      receiptKeyringSettings({ ...PRODUCTION, RECEIPT_KEYRING: `k1:${key},k1:${key}` }),
    ).toThrow(/kid en double/);
  });

  it('hors production sans variable : clé de test', () => {
    const config = receiptKeyringSettings({ NODE_ENV: 'test' });
    expect(config.receiptActiveKid).toBe('test');
    expect(config.receiptKeyring.get('test')?.toString('base64')).toBe(TEST_KEY_B64);
  });

  it('la configuration commune ne lit ni n’exige l’anneau (processus public seul, OP-N324)', () => {
    const { RECEIPT_KEYRING: _k, RECEIPT_ACTIVE_KID: _a, ...env } = PRODUCTION;
    const config = loadConfig(env) as unknown as Record<string, unknown>;
    expect(Object.keys(config).join()).not.toMatch(/receipt(Keyring|ActiveKid)/);
  });

  it('seul le coffre lit l’anneau ; seul AppModule importe son module', () => {
    const files = sources(SRC);
    const callers = files.filter(
      (f) =>
        !f.endsWith(join('config', 'config.ts')) &&
        /receiptKeyringSettings\s*\(/.test(readFileSync(f, 'utf8')),
    );
    expect(callers.map((f) => f.slice(SRC.length + 1))).toEqual([
      join('receipts', 'receipt-vault.ts'),
    ]);
    const importers = files.filter((f) =>
      /import \{[^}]*\bReceiptVaultModule\b[^}]*\} from/.test(readFileSync(f, 'utf8')),
    );
    expect(importers.map((f) => f.slice(SRC.length + 1))).toEqual(['app.module.ts']);
  });
});
