// Signataire réel des jetons d'appareil (mission 12b-2, WP04, T017) : forme du JWS, vérification avant remise,
// borne de taille, erreurs, clé active seule.
import { randomBytes } from 'node:crypto';
import { createLocalJWKSet, decodeJwt, decodeProtectedHeader, jwtVerify } from 'jose';
import { generateKeyPairSync } from 'node:crypto';
import {
  DeviceKeysUnavailableError,
  DeviceKeyError,
  type SigningKms,
} from '../../../src/device-keys/device-signing-keys';
import { DeviceTokenService } from '../../../src/device-tokens/device-token.service';
import { FakeTokenSigner } from '../../../src/device-tokens/fake-token-signer';
import { KmsTokenSigner } from '../../../src/device-tokens/kms-token-signer';
import { b64, signerWorld, TOKEN_CONFIG } from './kms-signer-world';

const now = new Date('2026-11-30T10:00:00Z');
const claimsOf = () => ({
  iss: TOKEN_CONFIG.deviceTokenIssuer,
  aud: 'cashless-device',
  sub: 'dev-1',
  iat: Math.floor(now.getTime() / 1000),
  exp: Math.floor(now.getTime() / 1000) + 900,
  jti: 'j1',
});
const terminal = () => {
  const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  return publicKey.export({ type: 'spki', format: 'der' });
};
const input = () => ({
  deviceId: '0b6f2a54-3d1e-4c7a-9f3b-1a2b3c4d5e6f',
  operatorId: '7c1d9e20-5a4b-4f6c-8d2e-9a8b7c6d5e4f',
  serial: 'SN-0001',
  eventId: null,
  signingSpki: terminal(),
  familyId: 'f1e2d3c4-b5a6-4978-8695-a4b3c2d1e0f9',
});

describe('KmsTokenSigner : forme du jeton', () => {
  it('JWS compact à trois segments, en-tête exact, vérifié par jose avec le seul JWKS', async () => {
    const world = await signerWorld({ activeIndex: 1 });
    const token = await world.signer.sign(claimsOf());
    const segments = token.split('.');
    expect(segments).toHaveLength(3);
    expect(token).not.toContain('=');
    expect(Buffer.from(segments[0]!, 'base64url').toString('utf8')).toBe(
      JSON.stringify({ alg: 'ES256', kid: world.jwks.kids[1], typ: 'device+jwt' }),
    );
    expect(Buffer.from(segments[2]!, 'base64url')).toHaveLength(64);
    const { payload } = await jwtVerify(token, createLocalJWKSet(world.jwks.jwks), {
      algorithms: ['ES256'],
      typ: 'device+jwt',
      currentDate: now,
    });
    expect(payload).toMatchObject({ sub: 'dev-1', jti: 'j1' });
    expect(Buffer.from(segments[1]!, 'base64url').toString('utf8')).toBe(
      JSON.stringify(claimsOf()),
    );
  });

  it('les claims émis par issue() égalent ceux du faux pour la même entrée (même contrat)', async () => {
    const world = await signerWorld();
    const fake = await FakeTokenSigner.create();
    const real = new DeviceTokenService(world.signer, TOKEN_CONFIG);
    const mock = new DeviceTokenService(fake, TOKEN_CONFIG);
    const entry = input();
    const a = decodeJwt((await real.issue(entry, now)).token);
    const b = decodeJwt((await mock.issue(entry, now)).token);
    const { jti: jtiA, ...restA } = a;
    const { jti: jtiB, ...restB } = b;
    expect(restA).toEqual(restB);
    expect([typeof jtiA, typeof jtiB]).toEqual(['string', 'string']);
    // Le service vérifie ses propres jetons (en-tête `typ`, `kid`, ES256).
    await expect(real.verify((await real.issue(entry)).token)).resolves.toMatchObject({
      deviceId: entry.deviceId,
    });
  });

  it('un r ou un s plus court que 32 octets donne un jeton valide quand même', async () => {
    const world = await signerWorld();
    const jwks = createLocalJWKSet(world.jwks.jwks);
    let short = 0;
    // Chaque composante commence par un octet nul avec une probabilité de 1/256 : on tire jusqu'à en voir.
    for (let i = 0; i < 4000 && short < 2; i += 1) {
      const token = await world.signer.sign({ ...claimsOf(), jti: randomBytes(8).toString('hex') });
      const raw = Buffer.from(token.split('.')[2]!, 'base64url');
      if (raw[0] === 0 || raw[32] === 0) {
        short += 1;
        await expect(
          jwtVerify(token, jwks, { algorithms: ['ES256'], currentDate: now }),
        ).resolves.toBeDefined();
      }
    }
    expect(short).toBeGreaterThan(0);
  }, 60_000);

  it('l’en-tête porte toujours le kid de l’entrée ACTIVE, jamais celui d’une clé retirée', async () => {
    const world = await signerWorld({ count: 3, activeIndex: 2 });
    for (let i = 0; i < 5; i += 1) {
      const header = decodeProtectedHeader(await world.signer.sign(claimsOf()));
      expect(header.kid).toBe(world.jwks.kids[2]);
    }
    // Les clés retirées restent publiques (acceptées en vérification) mais ne signent pas.
    expect([...world.signer.publicJwks().keys()].sort()).toEqual([...world.jwks.kids].sort());
    expect(world.signer.kid).toBe(world.jwks.kids[2]);
    // Deux entrées actives ou aucune : refus à la construction.
    const twoActive = world.entries.map((entry) => ({ ...entry, active: true }));
    expect(() => new KmsTokenSigner(world.keys, twoActive)).toThrow();
    expect(() => new KmsTokenSigner(world.keys, [])).toThrow();
  });

  it('publicJwk() : copie de la clé active, sans champ privé ; publicJwks() : Map de tous les kid', async () => {
    const world = await signerWorld();
    const jwk = world.signer.publicJwk();
    expect(Object.keys(jwk).sort()).toEqual(['alg', 'crv', 'kid', 'kty', 'x', 'y']);
    jwk.x = 'altéré';
    expect(world.signer.publicJwk().x).not.toBe('altéré');
    expect(world.signer.publicJwks()).toBeInstanceOf(Map);
    expect(world.signer.publicJwks().size).toBe(2);
    expect(world.signer.isFake).toBe(false);
    expect(world.signer.service).toBe('device-token-signer');
  });
});

describe('KmsTokenSigner : vérification avant remise (jose)', () => {
  const noLeak = (error: unknown, token: string | null) => {
    const text = JSON.stringify(error, Object.getOwnPropertyNames(error as object));
    expect(text).not.toMatch(/eyJ/);
    if (token !== null) expect(text).not.toContain(token.split('.')[2]!);
  };

  it('KMS lié à une autre clé que celle du JWKS : rien n’est remis', async () => {
    const world = await signerWorld();
    const other = await signerWorld(); // autre FakeKms, autres clés, mêmes noms de champs
    // Signataire dont KMS signe avec une clé étrangère au JWKS déclaré.
    const wrongKeys = other.keys;
    const signer = new KmsTokenSigner(wrongKeys, world.entries);
    const error = await signer.sign(claimsOf()).then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toMatch(/ne se vérifie pas/);
    noLeak(error, null);
  });

  it('signature corrompue d’un octet (DER encore canonique) : rien n’est remis', async () => {
    const corrupt = (kms: import('../../../src/kms/fake-kms').FakeKms): SigningKms => ({
      publicKey: (ref) => kms.publicKey(ref),
      sign: async (ref, message) => {
        const der = Buffer.from(await kms.sign(ref, message));
        der[der.length - 1] = der[der.length - 1]! ^ 0x01; // dernier octet de s : reste un INTEGER canonique
        return der;
      },
    });
    const world = await signerWorld({ wrap: corrupt });
    const error = await world.signer.sign(claimsOf()).then(
      () => null,
      (e: unknown) => e,
    );
    expect((error as Error).message).toMatch(/ne se vérifie pas/);
    noLeak(error, null);
  });

  it('DER non canonique de KMS : refusé, rien n’est remis', async () => {
    const padded = (kms: import('../../../src/kms/fake-kms').FakeKms): SigningKms => ({
      publicKey: (ref) => kms.publicKey(ref),
      sign: async (ref, message) => {
        const der = await kms.sign(ref, message);
        // Zéro de tête superflu devant r : encodage non minimal.
        const rLength = der[3]!;
        const r = Buffer.concat([Buffer.from([0x00]), der.subarray(4, 4 + rLength)]);
        const rest = der.subarray(4 + rLength);
        const body = Buffer.concat([Buffer.from([0x02, r.length]), r, rest]);
        return Buffer.concat([Buffer.from([0x30, body.length]), body]);
      },
    });
    const world = await signerWorld({ wrap: padded });
    await expect(world.signer.sign(claimsOf())).rejects.toThrow(/DER refusée/);
  });
});

describe('KmsTokenSigner : bornes et erreurs', () => {
  it('un message de plus de 4 096 octets est refusé sans appel à KMS', async () => {
    const world = await signerWorld();
    await expect(world.signer.sign({ ...claimsOf(), pad: 'x'.repeat(5000) })).rejects.toThrow(
      /trop long/,
    );
    expect(world.kms.calls.sign).toBe(0);
  });

  it('KMS en panne : DeviceKeysUnavailableError traverse, sans devenir une erreur interne', async () => {
    const world = await signerWorld();
    world.kms.failNext('sign');
    await expect(world.signer.sign(claimsOf())).rejects.toBeInstanceOf(DeviceKeysUnavailableError);
  });

  it('état non vérifié : même refus temporaire', async () => {
    const world = await signerWorld();
    world.state.status = 'UNVERIFIED';
    await expect(world.signer.sign(claimsOf())).rejects.toBeInstanceOf(DeviceKeysUnavailableError);
    expect(world.kms.calls.sign).toBe(0);
  });

  it('clé désactivée : erreur de clé (interne), pas une indisponibilité', async () => {
    const world = await signerWorld();
    await world.kms.disableKey(world.refs[0]!);
    const error = await world.signer.sign(claimsOf()).then(
      () => null,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(DeviceKeyError);
    expect(error).not.toBeInstanceOf(DeviceKeysUnavailableError);
    const text = JSON.stringify(error, Object.getOwnPropertyNames(error as object));
    expect(text).not.toContain(world.refs[0]!);
  });

  it('ni claims, ni signature, ni référence de clé dans les messages d’erreur', async () => {
    const world = await signerWorld();
    const secret = { ...claimsOf(), sub: 'sujet-secret-123' };
    world.kms.failNext('sign');
    const error = await world.signer.sign(secret).then(
      () => null,
      (e: unknown) => e,
    );
    const text = JSON.stringify(error, Object.getOwnPropertyNames(error as object));
    expect(text).not.toContain('sujet-secret-123');
    expect(text).not.toContain(b64(JSON.stringify(secret)));
    expect(text).not.toContain(world.refs[0]!);
  });
});
