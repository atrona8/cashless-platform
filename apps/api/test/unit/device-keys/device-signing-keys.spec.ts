// Signataire lié (mission 12b-2, WP02, C-006) : aucune référence arbitraire, délai, traduction des erreurs, état.
import 'reflect-metadata';
import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as x509 from '@peculiar/x509';
import { createHash, webcrypto } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPublicKey, verify } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '../../../src/config/config';
import {
  createDeviceKeysParts,
  createDeviceSigningKeys,
  DeviceKeysModule,
  type DeviceKeysConfig,
} from '../../../src/device-keys/device-keys.module';
import {
  bindDeviceSigningKeys,
  DEVICE_SIGNING_KEYS,
  DeviceKeysState,
  DeviceKeyError,
  DeviceKeysUnavailableError,
  type DeviceSigningKeys,
} from '../../../src/device-keys/device-signing-keys';
import { FakeKms } from '../../../src/kms/fake-kms';
import { createDeviceSigningKms } from '../../../src/kms/kms.module';
import { KMS_PROVIDER } from '../../../src/kms/production-guard';
import { SIGN_PORT } from '../../../src/kms/kms.ports';
import { FakeInProductionError } from '../../../src/kms/production-guard';
import { WorkerRegistry } from '../../../src/processes/worker';
import {
  makeAuthorityBundle,
  makeTokenJwks,
  publicJwkOf,
  writeBundle,
  writeJwks,
} from '../../support/device-keys-fixtures';
import { FAKE_AWS_CREDENTIALS, startFakeKms } from '../../support/fake-servers/kms';

const message = Buffer.from('à signer');
const verifyDer = (spki: Buffer, signature: Buffer, data: Uint8Array = message): boolean =>
  verify(
    'sha256',
    data,
    { key: createPublicKey({ key: spki, format: 'der', type: 'spki' }), dsaEncoding: 'der' },
    signature,
  );

async function setup(options: { timeoutMs?: number } = {}) {
  const kms = new FakeKms();
  const caRef = await kms.createKey('ECC_NIST_P256');
  const tokenRef = await kms.createKey('ECC_NIST_P256');
  const config: DeviceKeysConfig = {
    production: false,
    externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
    deviceCaKeyRef: caRef,
    deviceTokenKeyRef: tokenRef,
    deviceKeysKmsTimeoutMs: options.timeoutMs ?? 5000,
  };
  const parts = createDeviceKeysParts(config, kms);
  parts.state.status = 'READY';
  kms.resetCalls();
  return { kms, caRef, tokenRef, config, ...parts };
}

describe('DeviceSigningKeys : références liées (C-006)', () => {
  it('chaque usage signe avec la clé de SA référence, et pas avec l’autre', async () => {
    const { kms, keys, caRef, tokenRef } = await setup();
    const ca = await keys.sign('ca', message);
    const token = await keys.sign('token', message);
    expect(verifyDer(await kms.publicKey(caRef), ca)).toBe(true);
    expect(verifyDer(await kms.publicKey(tokenRef), ca)).toBe(false);
    expect(verifyDer(await kms.publicKey(tokenRef), token)).toBe(true);
    expect(verifyDer(await kms.publicKey(caRef), token)).toBe(false);
  });

  it('KMS ne reçoit que les deux références configurées, quel que soit l’argument', async () => {
    const { kms, keys, caRef, tokenRef } = await setup();
    const seen: string[] = [];
    const sign = kms.sign.bind(kms);
    const publicKey = kms.publicKey.bind(kms);
    kms.sign = (ref, data) => (seen.push(ref), sign(ref, data));
    kms.publicKey = (ref) => (seen.push(ref), publicKey(ref));
    await keys.sign('ca', message);
    await keys.sign('token', message);
    await keys.activePublicKey('ca');
    await keys.activePublicKey('token');
    // @ts-expect-error aucun argument ne porte une référence de clé
    await keys.sign('ca', message, 'fake-kms:ecc:autre').catch(() => undefined);
    await expect(keys.sign('autre' as never, message)).rejects.toThrow('inconnu');
    expect(seen).toEqual([caRef, tokenRef, caRef, tokenRef, caRef]);
    expect(new Set(seen)).toEqual(new Set([caRef, tokenRef]));
  });

  it('la configuration modifiée après coup ne change pas les références', async () => {
    const { kms, keys, config, caRef } = await setup();
    const seen: string[] = [];
    const sign = kms.sign.bind(kms);
    kms.sign = (ref, data) => (seen.push(ref), sign(ref, data));
    (config as { deviceCaKeyRef: string | null }).deviceCaKeyRef = 'fake-kms:ecc:autre';
    await keys.sign('ca', message);
    expect(seen).toEqual([caRef]);
  });

  it('createDeviceSigningKeys : fabrique publique, mode fake READY avec FakeKms injecté', async () => {
    const keys = createDeviceSigningKeys(
      { production: false, externalModes: { deviceKeys: 'fake' } as AppConfig['externalModes'] },
      new FakeKms(),
    );
    expect(keys.isFake).toBe(true);
    expect(keys.status()).toBe('READY');
    expect((await keys.sign('token', message)).length).toBeGreaterThan(60);
  });

  it('la table de références est copiée : modifier l’objet fourni ensuite ne change rien', async () => {
    const kms = new FakeKms();
    const refs = {
      ca: await kms.createKey('ECC_NIST_P256'),
      token: await kms.createKey('ECC_NIST_P256'),
    };
    const original = refs.ca;
    const seen: string[] = [];
    const keys = bindDeviceSigningKeys({
      kms: {
        sign: (ref, data) => (seen.push(ref), kms.sign(ref, data)),
        publicKey: (r) => kms.publicKey(r),
      },
      refs,
      timeoutMs: 1000,
      state: new DeviceKeysState('READY'),
      isFake: true,
      classify: () => 'other',
      onKeyError: () => undefined,
    });
    refs.ca = 'fake-kms:ecc:autre';
    await keys.sign('ca', message);
    expect(seen).toEqual([original]);
  });

  it('forme du jeton : sign, activePublicKey, status, isFake, rien d’autre, gelé', async () => {
    const { keys } = await setup();
    expect(Object.keys(keys).sort()).toEqual(['activePublicKey', 'isFake', 'sign', 'status']);
    expect(Object.isFrozen(keys)).toBe(true);
    for (const forbidden of ['kms', 'createKey', 'disableKey', 'generateMac', 'publicKey'])
      expect(forbidden in keys).toBe(false);
  });

  it('message de plus de 4 096 octets refusé avant l’appel, 4 096 accepté', async () => {
    const { kms, keys } = await setup();
    await expect(keys.sign('ca', Buffer.alloc(4097))).rejects.toThrow('trop long');
    expect(kms.calls.sign).toBe(0);
    await keys.sign('ca', Buffer.alloc(4096));
    expect(kms.calls.sign).toBe(1);
  });

  it('hors de READY, sign est refusé sans appeler KMS ; activePublicKey reste permis', async () => {
    const { kms, keys, state } = await setup();
    for (const status of ['UNVERIFIED', 'MISMATCH'] as const) {
      state.status = status;
      await expect(keys.sign('ca', message)).rejects.toBeInstanceOf(DeviceKeysUnavailableError);
      expect(keys.status()).toBe(status);
    }
    expect(kms.calls.sign).toBe(0);
    await keys.activePublicKey('ca');
    expect(kms.calls.publicKey).toBe(1);
  });
});

describe('DeviceSigningKeys : délai et traduction des erreurs', () => {
  afterEach(() => jest.useRealTimers());

  it('KMS muet : DeviceKeysUnavailableError à timeoutMs, minuteur annulé, rejet tardif absorbé', async () => {
    jest.useFakeTimers();
    const late: { reject?: (error: Error) => void } = {};
    const parts = createDeviceKeysParts(
      {
        production: false,
        externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
        deviceCaKeyRef: 'a',
        deviceTokenKeyRef: 'b',
        deviceKeysKmsTimeoutMs: 700,
      },
      {
        sign: () => new Promise<Buffer>((_ok, ko) => (late.reject = ko)),
        publicKey: () => new Promise<Buffer>(() => undefined),
      },
    );
    parts.state.status = 'READY';
    const outcome = parts.keys.sign('ca', message).then(
      () => 'ok',
      (error: unknown) => error,
    );
    await jest.advanceTimersByTimeAsync(699);
    expect(jest.getTimerCount()).toBe(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(await outcome).toBeInstanceOf(DeviceKeysUnavailableError);
    expect(jest.getTimerCount()).toBe(0);
    late.reject!(new Error('tardif'));
    await jest.advanceTimersByTimeAsync(10); // aucun rejet non géré
  });

  it('un appel réussi annule aussi son minuteur', async () => {
    jest.useFakeTimers();
    const { keys } = await setup();
    await keys.sign('ca', message);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('KmsUnavailableError : indisponible (503)', async () => {
    const { kms, keys } = await setup();
    kms.failNext('sign');
    await expect(keys.sign('ca', message)).rejects.toBeInstanceOf(DeviceKeysUnavailableError);
  });

  it('clé désactivée : erreur interne (pas 503), alarme levée, sans la référence', async () => {
    const { kms, keys, caRef, alarmHook } = await setup();
    const raised = jest.fn();
    alarmHook.onKeyError = raised;
    await kms.disableKey(caRef);
    const error = await keys.sign('ca', message).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DeviceKeyError);
    expect(error).not.toBeInstanceOf(DeviceKeysUnavailableError);
    expect((error as Error).message).not.toContain(caRef);
    expect(raised).toHaveBeenCalledTimes(1);
  });

  it('erreur inattendue : interne, sans message de KMS ni référence', async () => {
    const parts = createDeviceKeysParts(
      {
        production: false,
        externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
        deviceCaKeyRef: 'ref-secrete',
        deviceTokenKeyRef: 'b',
      },
      {
        sign: () => Promise.reject(new Error('arn:aws:kms:ref-secrete boom')),
        publicKey: () => Promise.reject(new Error('boom')),
      },
    );
    parts.state.status = 'READY';
    const error = (await parts.keys.sign('ca', message).catch((e: unknown) => e)) as Error;
    expect(error).not.toBeInstanceOf(DeviceKeysUnavailableError);
    expect(error.message).not.toMatch(/ref-secrete|boom/);
  });
});

describe('createDeviceSigningKms (kms.module.ts)', () => {
  it('forme : sign et publicKey seulement, gelé, pas de generateMac ni d’administration', () => {
    for (const mode of ['fake', 'real'] as const) {
      const kms = createDeviceSigningKms({
        production: false,
        externalModes: { deviceKeys: mode },
        aws: { region: 'eu-west-3', endpoint: null },
      });
      expect(Object.keys(kms).sort()).toEqual(['publicKey', 'sign']);
      expect(Object.isFrozen(kms)).toBe(true);
      for (const name of ['generateMac', 'createKey', 'disableKey', 'decrypt', 'generateDataKey'])
        expect(name in kms).toBe(false);
    }
  });

  it('faux refusé en production', () => {
    expect(() =>
      createDeviceSigningKms({ production: true, externalModes: { deviceKeys: 'fake' } }),
    ).toThrow(FakeInProductionError);
    expect(() =>
      createDeviceKeysParts({ production: true, externalModes: undefined }, new FakeKms()),
    ).toThrow(FakeInProductionError);
  });

  it('adaptateur réel sur un faux serveur local : signature vérifiable, aucune autre opération', async () => {
    const server = await startFakeKms();
    const saved = { ...process.env };
    Object.assign(process.env, {
      AWS_ACCESS_KEY_ID: FAKE_AWS_CREDENTIALS.accessKeyId,
      AWS_SECRET_ACCESS_KEY: FAKE_AWS_CREDENTIALS.secretAccessKey,
    });
    try {
      const key = server.addKey('ECC_NIST_P256');
      const kms = createDeviceSigningKms({
        production: false,
        externalModes: { deviceKeys: 'real' },
        aws: { region: 'eu-west-3', endpoint: server.url },
      });
      const signature = await kms.sign(key.arn, message);
      expect(verifyDer(await kms.publicKey(key.arn), signature)).toBe(true);
      expect(server.calls.map((c) => c.operation).sort()).toEqual(['GetPublicKey', 'Sign']);
    } finally {
      process.env = saved;
      await server.close();
    }
  });
});

describe('DeviceKeysModule', () => {
  function appConfig(overrides: Record<string, unknown>): AppConfig {
    return { production: false, ...overrides } as unknown as AppConfig;
  }
  async function compile(config: AppConfig) {
    @Global()
    @Module({
      providers: [{ provide: APP_CONFIG, useValue: config }, WorkerRegistry],
      exports: [APP_CONFIG, WorkerRegistry],
    })
    class ConfigStub {}
    return Test.createTestingModule({ imports: [ConfigStub, DeviceKeysModule] }).compile();
  }

  it('mode fake : isFake, READY, références fake, signature vérifiable', async () => {
    const module = await compile(appConfig({ externalModes: { deviceKeys: 'fake' } }));
    const keys = module.get<DeviceSigningKeys>(DEVICE_SIGNING_KEYS, { strict: false });
    expect(keys.isFake).toBe(true);
    expect(keys.status()).toBe('READY');
    const ca = await keys.sign('ca', message);
    expect(verifyDer(await keys.activePublicKey('ca'), ca)).toBe(true);
    expect(verifyDer(await keys.activePublicKey('token'), ca)).toBe(false);
    await module.close();
  });

  it('SIGN_PORT et KMS_PROVIDER ne se résolvent pas dans un module qui importe DeviceKeysModule', async () => {
    const module = await compile(appConfig({ externalModes: { deviceKeys: 'fake' } }));
    expect(() => module.get(SIGN_PORT, { strict: false })).toThrow();
    expect(() => module.get(KMS_PROVIDER, { strict: false })).toThrow();
    await module.close();
  });

  it('mode real sans références : refus qui nomme le réglage', async () => {
    await expect(
      compile(appConfig({ externalModes: { deviceKeys: 'real' }, deviceTokenKeyRef: 'x' })),
    ).rejects.toThrow('DEVICE_CA_KEY_REF');
    await expect(
      compile(appConfig({ externalModes: { deviceKeys: 'real' }, deviceCaKeyRef: 'x' })),
    ).rejects.toThrow('DEVICE_TOKEN_KEY_REF');
  });

  it('faux en production : refus', async () => {
    await expect(
      compile(appConfig({ production: true, externalModes: { deviceKeys: 'fake' } })),
    ).rejects.toThrow(FakeInProductionError);
  });

  describe('mode real (faux serveur KMS local)', () => {
    let server: Awaited<ReturnType<typeof startFakeKms>>;
    let saved: NodeJS.ProcessEnv;
    beforeEach(async () => {
      server = await startFakeKms();
      saved = { ...process.env };
      Object.assign(process.env, {
        AWS_ACCESS_KEY_ID: FAKE_AWS_CREDENTIALS.accessKeyId,
        AWS_SECRET_ACCESS_KEY: FAKE_AWS_CREDENTIALS.secretAccessKey,
      });
    });
    afterEach(async () => {
      process.env = saved;
      await server.close().catch(() => undefined);
    });

    async function realConfig(endpoint: string) {
      const bundle = await makeAuthorityBundle(1);
      const jwks = await makeTokenJwks(1);
      const caKey = server.addKey('ECC_NIST_P256');
      const tokenKey = server.addKey('ECC_NIST_P256');
      return appConfig({
        externalModes: { deviceKeys: 'real' },
        aws: { region: 'eu-west-3', endpoint },
        deviceCaCertFile: bundle.file,
        deviceCaActiveCertSha256: bundle.activeSha256,
        deviceTokenPublicKeysFile: jwks.file,
        deviceTokenActiveKid: jwks.activeKid,
        deviceCaKeyRef: caKey.arn,
        deviceTokenKeyRef: tokenKey.arn,
        deviceKeysKmsTimeoutMs: 800,
      });
    }

    /** Matériel public concordant avec deux clés du faux KMS (certificat auto-signé par la clé du serveur). */
    async function matchingConfig(endpoint: string) {
      const ca = server.addKey('ECC_NIST_P256');
      const token = server.addKey('ECC_NIST_P256');
      const ec = { name: 'ECDSA', namedCurve: 'P-256' } as const;
      const pkcs8 = ca.privateKey!.export({ type: 'pkcs8', format: 'der' });
      const spki = ca.publicKey!.export({ type: 'spki', format: 'der' });
      const cert = await x509.X509CertificateGenerator.create({
        serialNumber: '01',
        subject: 'CN=Autorite WP02',
        issuer: 'CN=Autorite WP02',
        notBefore: new Date(Date.now() - 86_400_000),
        notAfter: new Date(Date.now() + 800 * 86_400_000),
        signingAlgorithm: { name: 'ECDSA', hash: 'SHA-256' },
        publicKey: await webcrypto.subtle.importKey('spki', spki, ec, true, ['verify']),
        signingKey: await webcrypto.subtle.importKey('pkcs8', pkcs8, ec, false, ['sign']),
        extensions: [
          new x509.BasicConstraintsExtension(true, 0, true),
          new x509.KeyUsagesExtension(x509.KeyUsageFlags.keyCertSign, true),
        ],
      });
      const dir = mkdtempSync(join(tmpdir(), 'wp02-'));
      cleanup.push(dir);
      const bundle = writeBundle(dir, [cert.toString('pem')]);
      const tokenJwk = publicJwkOf(token.publicKey!.export({ type: 'spki', format: 'der' }));
      const jwks = writeJwks(dir, { keys: [tokenJwk] });
      return {
        ca,
        token,
        config: appConfig({
          externalModes: { deviceKeys: 'real' },
          aws: { region: 'eu-west-3', endpoint },
          deviceCaCertFile: bundle,
          deviceCaActiveCertSha256: createHash('sha256')
            .update(Buffer.from(cert.rawData))
            .digest('hex'),
          deviceTokenPublicKeysFile: jwks,
          deviceTokenActiveKid: tokenJwk.kid,
          deviceCaKeyRef: ca.arn,
          deviceTokenKeyRef: token.arn,
          deviceKeysKmsTimeoutMs: 2000,
        }),
      };
    }
    const cleanup: string[] = [];
    afterAll(() => cleanup.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

    it('clés concordantes : démarrage réussi, READY, sign réussi, seules les deux références vues', async () => {
      const { ca, token, config } = await matchingConfig(server.url);
      const module = await compile(config);
      await module.init();
      const keys = module.get<DeviceSigningKeys>(DEVICE_SIGNING_KEYS, { strict: false });
      expect(keys.isFake).toBe(false);
      expect(keys.status()).toBe('READY');
      const signature = await keys.sign('ca', message);
      expect(verifyDer(await keys.activePublicKey('ca'), signature)).toBe(true);
      expect(verifyDer(ca.publicKey!.export({ type: 'spki', format: 'der' }), signature)).toBe(
        true,
      );
      await keys.sign('token', message);
      const seen = new Set(server.calls.map((c) => c.body.KeyId));
      expect(seen).toEqual(new Set([ca.arn, token.arn]));
      expect(new Set(server.calls.map((c) => c.operation))).toEqual(
        new Set(['GetPublicKey', 'Sign']),
      );
      const registry = module.get(WorkerRegistry, { strict: false });
      expect(registry.alarm()).toBe(0);
      await module.close();
    });

    it('UNVERIFIED puis reprise : une clé qui revient ne suffit pas, les deux ramènent à READY', async () => {
      const { config } = await matchingConfig(server.url);
      let now = Date.now();
      const clock = jest.spyOn(Date, 'now').mockImplementation(() => now);
      const logged = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      try {
        // Une des deux lectures de clé publique reçoit une refus d’accès forcé : indisponible.
        server.forceNext('GetPublicKey', { status: 400, type: 'AccessDeniedException' });
        const module = await compile(config);
        await module.init();
        const keys = module.get<DeviceSigningKeys>(DEVICE_SIGNING_KEYS, { strict: false });
        const registry = module.get(WorkerRegistry, { strict: false });
        expect(keys.status()).toBe('UNVERIFIED');
        expect(registry.alarm()).toBe(12);
        await expect(keys.sign('ca', message)).rejects.toBeInstanceOf(DeviceKeysUnavailableError);
        expect(server.calls.some((c) => c.operation === 'Sign')).toBe(false);
        now += 29_999;
        expect(await registry.runOnce()).toBe(0);
        now += 1;
        expect(await registry.runOnce()).toBe(1);
        // Le même état est vu par le signataire et par l'alarme.
        expect(keys.status()).toBe('READY');
        expect(registry.alarm()).toBe(0);
        await keys.sign('token', message);
        await module.close();
      } finally {
        clock.mockRestore();
        logged.mockRestore();
      }
    });

    it('refus de clé de KMS à l’usage : erreur interne, alarme 12 relevée par le registre', async () => {
      const { ca, config } = await matchingConfig(server.url);
      const module = await compile(config);
      await module.init();
      const keys = module.get<DeviceSigningKeys>(DEVICE_SIGNING_KEYS, { strict: false });
      const registry = module.get(WorkerRegistry, { strict: false });
      const logged = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      server.keys.get(ca.id)!.enabled = false;
      const error = await keys.sign('ca', message).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(DeviceKeyError);
      expect(error).not.toBeInstanceOf(DeviceKeysUnavailableError);
      expect(registry.alarm()).toBe(12);
      logged.mockRestore();
      await module.close();
    });

    it('clé de KMS discordante : l’initialisation échoue en nommant le réglage', async () => {
      const module = await compile(await realConfig(server.url));
      await expect(module.init()).rejects.toThrow('DEVICE_CA_KEY_REF');
      expect(server.calls.map((c) => c.operation).every((o) => o === 'GetPublicKey')).toBe(true);
    });

    it('KMS injoignable : démarrage réussi, UNVERIFIED, travailleur enregistré, alarme 12', async () => {
      const config = await realConfig(server.url);
      await server.close();
      const logged = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      const module = await compile(config);
      await module.init();
      expect(logged).toHaveBeenCalledWith(
        JSON.stringify({ level: 'ALERT', event: 'DEVICE_KEYS_UNVERIFIED' }),
      );
      logged.mockRestore();
      const keys = module.get<DeviceSigningKeys>(DEVICE_SIGNING_KEYS, { strict: false });
      expect(keys.status()).toBe('UNVERIFIED');
      await expect(keys.sign('ca', message)).rejects.toBeInstanceOf(DeviceKeysUnavailableError);
      const registry = module.get(WorkerRegistry, { strict: false });
      expect(registry.names()).toEqual(['device-keys-check']);
      expect(registry.alarm()).toBe(12);
      await module.close();
    });
  });
});
