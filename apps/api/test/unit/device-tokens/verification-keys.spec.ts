// Vérification multi-kid, modules de vérification et de signature, garde de production, portée d'import, NFR-002
// (mission 12b-2, WP04, T018).
import 'reflect-metadata';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as jose from 'jose';
import { APP_CONFIG, type AppConfig } from '../../../src/config/config';
import type { DeviceSigningKeys } from '../../../src/device-keys/device-signing-keys';
import {
  DEVICE_TOKEN_AUDIENCE,
  DeviceTokenError,
  DeviceTokenService,
} from '../../../src/device-tokens/device-token.service';
import {
  createDeviceTokenSigner,
  DeviceTokenSigningModule,
} from '../../../src/device-tokens/device-token-signing.module';
import {
  createVerificationKeys,
  DeviceTokensModule,
  jwksVerificationKeys,
} from '../../../src/device-tokens/device-tokens.module';
import { FakeTokenSigner } from '../../../src/device-tokens/fake-token-signer';
import { KmsTokenSigner } from '../../../src/device-tokens/kms-token-signer';
import {
  TOKEN_SIGNER,
  TOKEN_VERIFICATION_KEYS,
} from '../../../src/device-tokens/token-signer.port';
import { FakeInProductionError, UntriedInProductionError } from '../../../src/kms/production-guard';
import { makeAuthorityBundle, writeJwks } from '../../support/device-keys-fixtures';
import { b64, forgeWith, signerWorld, TOKEN_CONFIG } from './kms-signer-world';

// Compte les importations de clés : un `kid` refusé ne doit en provoquer aucune.
jest.mock('jose', () => {
  const actual = jest.requireActual('jose');
  return { ...actual, importJWK: jest.fn(actual.importJWK) };
});
const importSpy = jose.importJWK as unknown as jest.Mock;

const now = Math.floor(Date.now() / 1000);
const claims = (overrides: Record<string, unknown> = {}) => ({
  iss: TOKEN_CONFIG.deviceTokenIssuer,
  aud: DEVICE_TOKEN_AUDIENCE,
  sub: 'dev-1',
  operator_id: 'op-1',
  serial: 'SN-1',
  event_id: null,
  cnf: { jkt: 'jkt-1' },
  fid: 'fam-1',
  iat: now,
  exp: now + 900,
  jti: 'jti-1',
  ...overrides,
});
const header = (kid: string) => ({ alg: 'ES256', kid, typ: 'device+jwt' });

/** Service qui vérifie avec le seul JWKS (comme `tag-keys`), sans signataire. */
const verifierOf = (file: string, activeKid: string) =>
  new DeviceTokenService(
    null,
    TOKEN_CONFIG,
    jwksVerificationKeys({
      production: false,
      externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
      deviceTokenPublicKeysFile: file,
      deviceTokenActiveKid: activeKid,
    })!,
  );

describe('vérification : refus du kid avant toute cryptographie', () => {
  const rawToken = (headerJson: string) =>
    `${b64(headerJson)}.${b64(JSON.stringify(claims()))}.${b64(Buffer.alloc(64, 1))}`;

  it.each([
    ['inconnu', '{"alg":"ES256","kid":"inconnu","typ":"device+jwt"}'],
    ['absent', '{"alg":"ES256","typ":"device+jwt"}'],
    ['non chaîne', '{"alg":"ES256","kid":123,"typ":"device+jwt"}'],
    ['vide', '{"alg":"ES256","kid":"","typ":"device+jwt"}'],
    ['__proto__', '{"alg":"ES256","kid":"__proto__","typ":"device+jwt"}'],
    ['constructor', '{"alg":"ES256","kid":"constructor","typ":"device+jwt"}'],
    ['toString', '{"alg":"ES256","kid":"toString","typ":"device+jwt"}'],
  ])('kid %s : DeviceTokenError, aucune clé importée', async (_name, headerJson) => {
    const world = await signerWorld();
    const service = verifierOf(world.jwks.file, world.jwks.activeKid);
    importSpy.mockClear();
    await expect(service.verify(rawToken(headerJson))).rejects.toThrow(DeviceTokenError);
    expect(importSpy).not.toHaveBeenCalled();
  });

  it('contrôle : un kid déclaré est importé une fois, puis la clé importée est réutilisée (cache)', async () => {
    const world = await signerWorld();
    const service = verifierOf(world.jwks.file, world.jwks.activeKid);
    const token = await world.signer.sign(claims());
    importSpy.mockClear();
    await service.verify(token);
    await service.verify(token);
    await service.verify(token);
    expect(importSpy).toHaveBeenCalledTimes(1);
  });
});

describe('vérification : recouvrement de clés', () => {
  it('jeton de la clé retirée accepté, jeton de la clé active accepté, clé sortie du JWKS refusée', async () => {
    const world = await signerWorld({ count: 2, activeIndex: 1 }); // A = 0 (retirée), B = 1 (active)
    const [kidA, kidB] = world.jwks.kids as [string, string];
    const tokenA = await forgeWith(world, 0, header(kidA), claims());
    const tokenB = await world.signer.sign(claims());
    const service = verifierOf(world.jwks.file, kidB);
    await expect(service.verify(tokenA)).resolves.toMatchObject({ deviceId: 'dev-1' });
    await expect(service.verify(tokenB)).resolves.toMatchObject({ deviceId: 'dev-1' });
    // Rotation terminée : A sort du fichier (redémarrage), ses jetons sont refusés, ceux de B restent bons.
    const reduced = writeJwks(world.jwks.dir, { keys: [world.jwks.jwks.keys[1]] });
    const after = verifierOf(reduced, kidB);
    await expect(after.verify(tokenA)).rejects.toThrow(DeviceTokenError);
    await expect(after.verify(tokenB)).resolves.toBeDefined();
  });

  it('jeton signé par B mais portant le kid de A : refusé', async () => {
    const world = await signerWorld({ count: 2, activeIndex: 1 });
    const service = verifierOf(world.jwks.file, world.jwks.kids[1]!);
    const forged = await forgeWith(world, 1, header(world.jwks.kids[0]!), claims());
    await expect(service.verify(forged)).rejects.toThrow(DeviceTokenError);
  });

  it('alg none, HS256 (clé publique en secret), autre typ, autre iss, autre aud : refusés en mode réel', async () => {
    const world = await signerWorld();
    const kid = world.jwks.kids[0]!;
    const service = verifierOf(world.jwks.file, kid);
    await expect(service.verify(await world.signer.sign(claims()))).resolves.toBeDefined();
    const none = `${b64(JSON.stringify({ alg: 'none', kid, typ: 'device+jwt' }))}.${b64(
      JSON.stringify(claims()),
    )}.`;
    await expect(service.verify(none)).rejects.toThrow(DeviceTokenError);
    const secret = Buffer.from(world.jwks.jwks.keys[0]!.x!, 'base64url');
    const hs = await new jose.SignJWT(claims())
      .setProtectedHeader({ alg: 'HS256', kid, typ: 'device+jwt' })
      .sign(secret);
    await expect(service.verify(hs)).rejects.toThrow(DeviceTokenError);
    for (const forged of [
      await forgeWith(world, 0, { alg: 'ES256', kid, typ: 'JWT' }, claims()),
      await forgeWith(world, 0, header(kid), claims({ iss: 'https://autre.test' })),
      await forgeWith(world, 0, header(kid), claims({ aud: 'cashless-api' })),
    ])
      await expect(service.verify(forged)).rejects.toThrow(DeviceTokenError);
  });
});

describe('DeviceTokensModule : vérification sans signataire (tag-keys)', () => {
  async function tagKeysLike(world: Awaited<ReturnType<typeof signerWorld>>) {
    @Global()
    @Module({
      providers: [
        {
          provide: APP_CONFIG,
          useValue: {
            production: false,
            ...TOKEN_CONFIG,
            externalModes: { deviceKeys: 'real' },
            deviceTokenPublicKeysFile: world.jwks.file,
            deviceTokenActiveKid: world.jwks.activeKid,
          },
        },
      ],
      exports: [APP_CONFIG],
    })
    class Config {}
    return Test.createTestingModule({ imports: [Config, DeviceTokensModule] }).compile();
  }

  it('TOKEN_SIGNER n’est pas résoluble, verify fonctionne, issue lève une erreur interne', async () => {
    const world = await signerWorld();
    const moduleRef = await tagKeysLike(world);
    expect(() => moduleRef.get(TOKEN_SIGNER, { strict: false })).toThrow();
    const service = moduleRef.get(DeviceTokenService);
    await expect(service.verify(await world.signer.sign(claims()))).resolves.toBeDefined();
    await expect(
      service.issue({
        deviceId: 'd',
        operatorId: 'o',
        serial: 's',
        eventId: null,
        signingSpki: Buffer.alloc(0),
        familyId: 'f',
      }),
    ).rejects.toThrow(/aucun signataire/);
    expect(moduleRef.get(TOKEN_VERIFICATION_KEYS).publicJwks().size).toBe(2);
  });

  it('un module Nest ne reçoit pas de signataire réel en mode real avec le JWKS seul', async () => {
    const world = await signerWorld();
    const keys = jwksVerificationKeys({
      production: true,
      deviceTokenPublicKeysFile: world.jwks.file,
      deviceTokenActiveKid: world.jwks.activeKid,
    });
    expect(keys).not.toBeNull();
    expect((keys as unknown as { sign?: unknown }).sign).toBeUndefined();
    // Production sans réglage = real : le JWKS suffit, aucune garde `device-token-signer` ici.
    expect([...keys!.publicJwks().keys()]).toEqual(world.jwks.kids);
  });
});

describe('garde de production du signataire (device-token-signer)', () => {
  const stubKeys = (): DeviceSigningKeys => ({
    isFake: false,
    sign: () => Promise.reject(new Error('KMS appelé')),
    activePublicKey: () => Promise.reject(new Error('KMS appelé')),
    status: () => 'READY',
  });

  it('production + real hors liste : UntriedInProductionError, avant tout appel à KMS', async () => {
    const world = await signerWorld();
    const config = {
      production: true,
      externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
      deviceTokenPublicKeysFile: world.jwks.file,
      deviceTokenActiveKid: world.jwks.activeKid,
    };
    const keys = stubKeys();
    const call = () => createDeviceTokenSigner(config, keys, []);
    expect(call).toThrow(UntriedInProductionError);
    expect(call).toThrow(/device-token-signer/);
    // `production` sans réglage vaut `real` : même refus.
    expect(() =>
      createDeviceTokenSigner({ ...config, externalModes: undefined }, keys, []),
    ).toThrow(UntriedInProductionError);
  });

  it('production + faux : FakeInProductionError, même si la liste contient le service', () => {
    const config = { production: true, externalModes: { deviceKeys: 'fake' } as never };
    expect(() => createDeviceTokenSigner(config, null, ['device-token-signer'])).toThrow(
      FakeInProductionError,
    );
    expect(() => createVerificationKeys(config)).toThrow(FakeInProductionError);
  });

  it('production + real + service listé : démarre avec un signataire réel', async () => {
    const world = await signerWorld();
    const signer = await createDeviceTokenSigner(
      {
        production: true,
        externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
        deviceTokenPublicKeysFile: world.jwks.file,
        deviceTokenActiveKid: world.jwks.activeKid,
      },
      world.keys,
      ['device-token-signer'],
    );
    expect(signer).toBeInstanceOf(KmsTokenSigner);
    expect(signer.isFake).toBe(false);
  });

  it('hors production : faux partagé en mode fake, signataire réel en mode real explicite', async () => {
    const world = await signerWorld();
    const a = await createDeviceTokenSigner({ production: false }, null);
    const b = await createDeviceTokenSigner({ production: false }, null);
    expect(a).toBe(b);
    expect(a).toBeInstanceOf(FakeTokenSigner);
    const real = await createDeviceTokenSigner(
      {
        production: false,
        externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
        deviceTokenPublicKeysFile: world.jwks.file,
        deviceTokenActiveKid: world.jwks.activeKid,
      },
      world.keys,
    );
    expect(real).toBeInstanceOf(KmsTokenSigner);
  });

  it('module Nest : production + real hors liste refuse de démarrer', async () => {
    const world = await signerWorld();
    const bundle = await makeAuthorityBundle(1);
    @Global()
    @Module({
      providers: [
        {
          provide: APP_CONFIG,
          useValue: {
            production: true,
            ...TOKEN_CONFIG,
            externalModes: { deviceKeys: 'real' },
            aws: { region: 'eu-west-3', endpoint: null },
            deviceTokenPublicKeysFile: world.jwks.file,
            deviceTokenActiveKid: world.jwks.activeKid,
            deviceCaKeyRef: world.config.deviceCaKeyRef,
            deviceTokenKeyRef: world.config.deviceTokenKeyRef,
            deviceCaCertFile: bundle.file,
            deviceCaActiveCertSha256: bundle.activeSha256,
          },
        },
      ],
      exports: [APP_CONFIG],
    })
    class Config {}
    await expect(
      Test.createTestingModule({ imports: [Config, DeviceTokenSigningModule] }).compile(),
    ).rejects.toThrow(UntriedInProductionError);
  });
});

describe('portée d’import', () => {
  const SRC = join(__dirname, '../../../src');
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? walk(path) : path.endsWith('.ts') ? [path] : [];
    });
  const files = walk(SRC).map((path) => ({
    path: relative(SRC, path),
    text: readFileSync(path, 'utf8'),
  }));
  const importers = (list: Array<{ path: string; text: string }>) =>
    list
      .filter((file) =>
        [...file.text.matchAll(/from\s+'([^']+)'/g)].some((m) =>
          /device-token-signing\.module$/.test(m[1]!),
        ),
      )
      .map((file) => file.path);

  // Liste fermée (décision A du porteur, 30/11/2026, retouche hors carte de WP06) : le processus public, et la commande
  // d'essai `device-token-signer`, qui refuse NODE_ENV=production et qu'aucune racine de processus n'atteint
  // (`device-keys-trial.spec.ts`). Comparaison exacte.
  it('device-token-signing.module n’est importé que par processes/public.module.ts et la commande d’essai', () => {
    expect(importers(files).sort()).toEqual([
      'external-services/trial/device-keys-trial.ts',
      'processes/public.module.ts',
    ]);
  });

  it('contrôle : un import dans tag-keys.module.ts serait attrapé', () => {
    const mutated = files.map((file) =>
      file.path === 'processes/tag-keys.module.ts'
        ? {
            ...file,
            text: `${file.text}\nimport { X } from '../device-tokens/device-token-signing.module';`,
          }
        : file,
    );
    expect(importers(mutated).sort()).toEqual([
      'external-services/trial/device-keys-trial.ts',
      'processes/public.module.ts',
      'processes/tag-keys.module.ts',
    ]);
  });
});

describe('NFR-002 : coût de la vérification du signataire réel', () => {
  it('médiane du réel moins médiane du faux : moins de 1 ms sur 1 000 vérifications', async () => {
    const world = await signerWorld();
    const real = new DeviceTokenService(world.signer, TOKEN_CONFIG);
    const fake = new DeviceTokenService(await FakeTokenSigner.create(), TOKEN_CONFIG);
    const median = async (service: DeviceTokenService, token: string) => {
      const samples: number[] = [];
      for (let i = 0; i < 1000; i += 1) {
        const start = process.hrtime.bigint();
        await service.verify(token);
        samples.push(Number(process.hrtime.bigint() - start) / 1e6);
      }
      return samples.sort((a, b) => a - b)[500]!;
    };
    const input = (spkiDer: Buffer) => ({
      deviceId: 'd',
      operatorId: 'o',
      serial: 's',
      eventId: null,
      signingSpki: spkiDer,
      familyId: 'f',
    });
    const der = Buffer.from(
      (await world.kms.publicKey(world.refs[0]!)).toString('base64'),
      'base64',
    );
    const realToken = (await real.issue(input(der))).token;
    const fakeToken = (await fake.issue(input(der))).token;
    await real.verify(realToken); // amorçage du cache
    await fake.verify(fakeToken);
    const realMedian = await median(real, realToken);
    const fakeMedian = await median(fake, fakeToken);
    console.info(
      `NFR-002 médianes : réel ${realMedian.toFixed(4)} ms, faux ${fakeMedian.toFixed(4)} ms`,
    );
    expect(realMedian - fakeMedian).toBeLessThan(1);
  }, 60_000);
});
