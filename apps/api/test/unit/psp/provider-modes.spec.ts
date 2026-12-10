// Mission 14n : mode des PSP par fournisseur et coffre « fichier », HORS PRODUCTION seulement (règle 2 : aucun faux en
// production). Les valeurs lues dans les fichiers ne sont jamais reprises dans une erreur.
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig } from '../../../src/config/config';
import { assertNoFakeInProduction, FakeInProductionError } from '../../../src/kms/production-guard';
import { FakePspAdapter } from '../../../src/psp/fake/fake-psp-adapter';
import { FilePspSecretStore } from '../../../src/psp/file/file-psp-secret-store';
import { PspSecretError } from '../../../src/psp/psp-secret-store.port';
import { createPspAdapters, createPspSecretStore } from '../../../src/psp/psp.providers';
import { StripePspAdapter } from '../../../src/psp/stripe/stripe-adapter';
import { DEVICE_PRODUCTION } from '../../support/tls';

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
const LOCAL = { NODE_ENV: 'test' };

const HOLDER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const KEY = 'sk_test_CANARI-14n-do-not-leak';
const bind = (secretRef: string, holder = HOLDER, provider: 'STRIPE' | 'WAVE' = 'STRIPE') => ({
  provider,
  configurationId: 'c',
  holderPartyId: holder,
  secretRef,
});

describe('PSP_ADAPTER_MODES (réglage par fournisseur)', () => {
  const MODES = 'STRIPE:real,WAVE:fake,ORANGE_MONEY:fake';

  it('hors production : le réglage par fournisseur l’emporte sur PSP_ADAPTERS', () => {
    const config = loadConfig({ ...LOCAL, PSP_ADAPTER_MODES: MODES });
    expect(config.externalModes.psp).toBe('fake');
    expect(config.pspProviderModes).toEqual({
      STRIPE: 'real',
      WAVE: 'fake',
      ORANGE_MONEY: 'fake',
    });
    const registry = createPspAdapters(config);
    expect(registry.available).toBe(true);
    expect(registry.forProvider('STRIPE')).toBeInstanceOf(StripePspAdapter);
    expect(registry.forProvider('WAVE')).toBeInstanceOf(FakePspAdapter);
    expect(registry.forProvider('ORANGE_MONEY')).toBeInstanceOf(FakePspAdapter);
    // PayDunya, non listé : le défaut (`fake` hors production).
    expect(registry.forProvider('PAYDUNYA')).toBeInstanceOf(FakePspAdapter);
  });

  it('PSP_ADAPTERS=real : un fournisseur listé en fake reste fake, Orange Money réel reste absent', () => {
    const config = loadConfig({
      ...LOCAL,
      PSP_ADAPTERS: 'real',
      PSP_ADAPTER_MODES: 'WAVE:fake,ORANGE_MONEY:real',
    });
    const registry = createPspAdapters(config);
    expect(registry.forProvider('WAVE')).toBeInstanceOf(FakePspAdapter);
    expect(registry.forProvider('STRIPE')).toBeInstanceOf(StripePspAdapter);
    expect(() => registry.forProvider('ORANGE_MONEY')).toThrow(/PSP_UNAVAILABLE|unavailable/i);
  });

  it('absent : comportement inchangé', () => {
    expect(loadConfig(LOCAL).pspProviderModes).toEqual({});
  });

  it.each(['STRIPE', 'STRIPE:maybe', 'AUTRE:fake', 'STRIPE:real,STRIPE:fake', 'STRIPE:real:x'])(
    'valeur mal formée refusée : %s',
    (value) => {
      expect(() => loadConfig({ ...LOCAL, PSP_ADAPTER_MODES: value })).toThrow(/PSP_ADAPTER_MODES/);
    },
  );

  it('PRODUCTION : la variable refuse le démarrage, même avec tout réel', () => {
    expect(() => loadConfig({ ...PRODUCTION, PSP_ADAPTER_MODES: 'STRIPE:real' })).toThrow(
      /PSP_ADAPTER_MODES posé/,
    );
  });

  it('PRODUCTION : une configuration construite à la main avec un réglage par fournisseur est refusée', () => {
    expect(() =>
      createPspAdapters({ production: true, pspProviderModes: { WAVE: 'fake' } }),
    ).toThrow(FakeInProductionError);
    expect(() =>
      createPspAdapters({ production: true, pspProviderModes: { STRIPE: 'real' } }),
    ).toThrow(FakeInProductionError);
  });

  it('PRODUCTION : sans réglage, aucun faux (registre vide, jamais d’adaptateur simulé)', () => {
    const registry = createPspAdapters({ production: true });
    expect(registry.available).toBe(false);
    expect(registry.isFake).toBeUndefined();
  });

  it('un registre mixte est un faux pour la garde de production', () => {
    const registry = createPspAdapters(loadConfig({ ...LOCAL, PSP_ADAPTER_MODES: MODES }));
    expect(registry.isFake).toBe(true);
    expect(() => assertNoFakeInProduction(true, { 'les adaptateurs PSP': registry })).toThrow(
      FakeInProductionError,
    );
  });
});

describe('coffre « fichier » des secrets PSP', () => {
  let dir: string;
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'psp-secrets-14n-'));
    mkdirSync(join(dir, HOLDER), { recursive: true });
    writeFileSync(
      join(dir, HOLDER, 'stripe-test.json'),
      JSON.stringify({
        provider: 'STRIPE',
        credentials: { secret_key: KEY },
        notification: 'whsec_test',
      }),
    );
    writeFileSync(join(dir, HOLDER, 'casse.json'), '{ pas du json ' + KEY);
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  const store = () =>
    createPspSecretStore(
      loadConfig({ ...LOCAL, PSP_SECRET_STORE: 'file', PSP_SECRET_FILE_DIR: dir }),
    );

  it('lit le JSON de la référence, au format du coffre AWS', async () => {
    const secrets = await store().get(bind(`psp/${HOLDER}/stripe-test`));
    expect(secrets.credentials).toMatchObject({ provider: 'STRIPE' });
    expect((secrets.credentials as { secretKey: { reveal(): string } }).secretKey.reveal()).toBe(
      KEY,
    );
    expect(secrets.notification.previous).toBeNull();
  });

  it('une référence sans fichier retombe sur le faux coffre (références demo-*)', async () => {
    const secrets = await store().get(bind(`psp/${HOLDER}/demo-wave`, HOLDER, 'WAVE'));
    expect(secrets.credentials.provider).toBe('FAKE');
  });

  it('référence absente : repli faux seulement si le fournisseur est simulé, refus en réel', async () => {
    const env = { ...LOCAL, PSP_SECRET_STORE: 'file', PSP_SECRET_FILE_DIR: dir };
    const real = createPspSecretStore(loadConfig({ ...env, PSP_ADAPTER_MODES: 'STRIPE:real' }));
    const error = await real.get(bind(`psp/${HOLDER}/stripe-mal-tape`)).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: 'NOT_FOUND' });
    expect(String((error as Error).message)).not.toContain(dir);
    const fake = createPspSecretStore(loadConfig({ ...env, PSP_ADAPTER_MODES: 'STRIPE:fake' }));
    await expect(fake.get(bind(`psp/${HOLDER}/demo-card`))).resolves.toBeDefined();
  });

  it('refuse les liens symboliques (fichier et dossier du détenteur)', async () => {
    const outside = mkdtempSync(join(tmpdir(), 'psp-outside-14n-'));
    writeFileSync(
      join(outside, 'x.json'),
      JSON.stringify({ provider: 'STRIPE', credentials: { secret_key: KEY }, notification: 'w' }),
    );
    symlinkSync(join(outside, 'x.json'), join(dir, HOLDER, 'lien.json'));
    symlinkSync(outside, join(dir, OTHER));
    try {
      await expect(store().get(bind(`psp/${HOLDER}/lien`))).rejects.toMatchObject({
        code: 'REF_INVALID',
      });
      await expect(store().get(bind(`psp/${OTHER}/x`, OTHER))).rejects.toMatchObject({
        code: 'REF_INVALID',
      });
    } finally {
      rmSync(outside, { recursive: true, force: true });
    }
  });

  it('un autre détenteur, une sortie du dossier et un fournisseur différent sont refusés', async () => {
    await expect(store().get(bind(`psp/${OTHER}/stripe-test`))).rejects.toMatchObject({
      code: 'HOLDER_MISMATCH',
    });
    await expect(store().get(bind(`psp/${HOLDER}/../${OTHER}/x`))).rejects.toMatchObject({
      code: 'REF_INVALID',
    });
    await expect(
      store().get(bind(`psp/${HOLDER}/stripe-test`, HOLDER, 'WAVE')),
    ).rejects.toMatchObject({ code: 'REF_INVALID' });
  });

  it('ne reprend jamais une valeur dans une erreur', async () => {
    const error = await store()
      .get(bind(`psp/${HOLDER}/casse`))
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PspSecretError);
    expect(
      JSON.stringify(error) + String((error as Error).message) + String((error as Error).stack),
    ).not.toContain(KEY);
  });

  it('est un faux pour la garde de production', () => {
    expect(new FilePspSecretStore(dir, store()).isFake).toBe(true);
    expect(() => assertNoFakeInProduction(true, { 'le coffre des secrets PSP': store() })).toThrow(
      FakeInProductionError,
    );
  });

  it('PRODUCTION : PSP_SECRET_STORE=file et PSP_SECRET_FILE_DIR refusent le démarrage', () => {
    expect(() =>
      loadConfig({ ...PRODUCTION, PSP_SECRET_STORE: 'file', PSP_SECRET_FILE_DIR: dir }),
    ).toThrow(/coffre fichier interdit en production/);
    expect(() => loadConfig({ ...PRODUCTION, PSP_SECRET_FILE_DIR: dir })).toThrow(
      /coffre fichier interdit en production/,
    );
    expect(() => createPspSecretStore({ production: true, pspSecretFileDir: dir })).toThrow(
      FakeInProductionError,
    );
  });

  it('hors production : dossier absolu obligatoire, et jamais sans PSP_SECRET_STORE=file', () => {
    expect(() => loadConfig({ ...LOCAL, PSP_SECRET_STORE: 'file' })).toThrow(/PSP_SECRET_FILE_DIR/);
    expect(() =>
      loadConfig({ ...LOCAL, PSP_SECRET_STORE: 'file', PSP_SECRET_FILE_DIR: 'relatif' }),
    ).toThrow(/absolu/);
    expect(() => loadConfig({ ...LOCAL, PSP_SECRET_FILE_DIR: dir })).toThrow(
      /PSP_SECRET_STORE=file/,
    );
  });
});
