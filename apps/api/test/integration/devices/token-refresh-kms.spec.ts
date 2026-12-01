// Renouvellement des jetons d'appareil avec le signataire RÉEL sur FakeKms (mission 12b-2, WP04, T019, T020 ; FR-009,
// SC-002, SC-003). L'autorité des terminaux reste le faux. Modèle : refresh.spec.ts. Base `cashless_wp04`.
import 'reflect-metadata';
import { randomBytes, randomUUID, sign } from 'node:crypto';
import { createLocalJWKSet, decodeProtectedHeader, jwtVerify, type JWK } from 'jose';
import { FakeDeviceCa } from '../../../src/device-ca/fake-device-ca';
import { createDeviceKeysParts } from '../../../src/device-keys/device-keys.module';
import { readTokenJwks } from '../../../src/device-keys/public-keys';
import { DeviceTokenService } from '../../../src/device-tokens/device-token.service';
import { KmsTokenSigner } from '../../../src/device-tokens/kms-token-signer';
import { TOKEN_VERIFICATION_KEYS } from '../../../src/device-tokens/token-signer.port';
import { refreshTokenHash } from '../../../src/devices/enrollment/refresh-token';
import { refreshProofMessage } from '../../../src/devices/tokens/refresh.dto';
import { TOKEN_SIGNER } from '../../../src/security/port-tokens';
import { startHttpsApp, type HttpsTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';
import { send, TestTerminal } from '../../support/test-terminal';
import {
  signerWorld,
  TOKEN_CONFIG,
  type SignerWorld,
} from '../../unit/device-tokens/kms-signer-world';

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('renouvellement avec le signataire réel (KMS) : 503 sans consommer le jeton', () => {
  let w: MediaWorld;
  let api: HttpsTestApp;
  let ca: FakeDeviceCa;
  let tokens: DeviceTokenService;
  let world: SignerWorld; // A (retirée, rang 0) et B (active, rang 1)
  let slow: SignerWorld; // KMS lent, délai de 100 ms
  // Le signataire du processus et ses clés de vérification sont des enveloppes modifiables par le test.
  const current = { signer: undefined as unknown as KmsTokenSigner };
  const accepted = { map: new Map<string, JWK>() };

  beforeAll(async () => {
    w = await createMediaWorld();
    world = await signerWorld({ count: 2, activeIndex: 1 });
    slow = await signerWorld({
      timeoutMs: 100,
      wrap: (kms) => ({
        publicKey: (ref) => kms.publicKey(ref),
        sign: async (ref, message) => {
          await pause(400);
          return kms.sign(ref, message);
        },
      }),
    });
    current.signer = world.signer;
    accepted.map = new Map(world.signer.publicJwks());
    const proxy = {
      isFake: false,
      service: 'device-token-signer' as const,
      get kid() {
        return current.signer.kid;
      },
      sign: (claims: Parameters<KmsTokenSigner['sign']>[0]) => current.signer.sign(claims),
      publicJwk: () => current.signer.publicJwk(),
      publicJwks: () => accepted.map,
    };
    api = await startHttpsApp(undefined, {
      identity: w.idp,
      overrides: [
        { provide: TOKEN_SIGNER, useValue: proxy },
        { provide: TOKEN_VERIFICATION_KEYS, useValue: proxy },
      ],
    });
    ca = await FakeDeviceCa.fromFiles({
      certFile: api.tls.deviceCaCertFile,
      keyFile: api.tls.deviceCaFakeKeyFile,
    });
    tokens = api.app.get(DeviceTokenService, { strict: false });
  }, 60_000);

  afterAll(async () => {
    await api?.close();
  });

  const enrolled = async (): Promise<TestTerminal> => {
    const t = await withOwner((db) =>
      new TestTerminal().enroll(db, { operatorId: w.ops.a, eventId: w.ids.eventA, ca }),
    );
    await t.issueToken(tokens);
    return t;
  };

  const refresh = (t: TestTerminal, nonce: string = randomBytes(16).toString('base64url')) => {
    const message = refreshProofMessage(nonce, t.serial, t.refreshToken);
    const signature = sign('sha256', message, {
      key: t.signing.privateKey,
      dsaEncoding: 'ieee-p1363',
    });
    return send(
      {
        url: new URL(`${api.baseUrl}/device-tokens/refresh`),
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-request-id': randomUUID() },
        body: JSON.stringify({
          serial: t.serial,
          refresh_token: t.refreshToken,
          nonce,
          signature: signature.toString('base64'),
        }),
        cert: t.certificatePem,
        key: t.signingPrivatePem,
      },
      api.tls.serverCaPem,
    );
  };

  /** `POST /taps` à corps vide : 400 si les trois preuves passent, 401 si le jeton est refusé. */
  const guarded = async (t: TestTerminal) =>
    (await t.request(api.baseUrl, api.tls.serverCaPem, { method: 'POST', path: '/taps', body: {} }))
      .status;

  const rowOf = async (token: string) =>
    (
      await ownerRows<{
        consumed_at: Date | null;
        revoked_at: Date | null;
        grace_used_at: Date | null;
      }>(
        'SELECT consumed_at, revoked_at, grace_used_at FROM device_refresh_token WHERE token_hash = $1',
        [refreshTokenHash(token)],
      )
    )[0]!;
  const count = async (sql: string, id: string) =>
    (await ownerRows<{ n: number }>(sql, [id]))[0]!.n;
  const nonces = (t: TestTerminal) =>
    count('SELECT count(*)::int AS n FROM device_request_nonce WHERE device_id = $1', t.deviceId);
  const audits = (t: TestTerminal) =>
    count('SELECT count(*)::int AS n FROM audit_log WHERE object_id = $1', t.deviceId);

  it('enrôlement puis renouvellement : jeton vérifié par le seul JWKS, kid = clé active, garde satisfaite', async () => {
    const t = await enrolled();
    const jwks = createLocalJWKSet(world.jwks.jwks);
    await jwtVerify(t.token, jwks, { algorithms: ['ES256'], typ: 'device+jwt' });
    expect(decodeProtectedHeader(t.token).kid).toBe(world.jwks.kids[1]);
    expect(await guarded(t)).toBe(400);
    const res = await refresh(t);
    expect(res.status).toBe(200);
    const issued = String(res.body.access_token);
    await jwtVerify(issued, jwks, { algorithms: ['ES256'], typ: 'device+jwt' });
    expect(decodeProtectedHeader(issued).kid).toBe(world.jwks.kids[1]);
    t.token = issued;
    t.refreshToken = String(res.body.refresh_token);
    expect(await guarded(t)).toBe(400);
  });

  it('KMS indisponible : 503 Retry-After 5, jeton de renouvellement non consommé, nonce consommé', async () => {
    const t = await enrolled();
    const old = t.refreshToken;
    const noncesBefore = await nonces(t);
    world.kms.failNext('sign');
    const nonce = randomBytes(16).toString('base64url');
    const failed = await refresh(t, nonce);
    expect([failed.status, failed.body.code]).toEqual([503, 'SERVICE_UNAVAILABLE']);
    expect(failed.headers['retry-after']).toBe('5');
    expect(await rowOf(old)).toEqual({ consumed_at: null, revoked_at: null, grace_used_at: null });
    expect(await nonces(t)).toBe(noncesBefore + 1);
    // Le même jeton de renouvellement, avec un nouveau nonce : réussit.
    const retry = await refresh(t);
    expect(retry.status).toBe(200);
    expect((await rowOf(old)).consumed_at).not.toBeNull();
    // L'ancien nonce reste consommé : rejeu refusé.
    const replay = await refresh(
      Object.assign(t, { refreshToken: String(retry.body.refresh_token) }),
      nonce,
    );
    expect([replay.status, replay.body.code]).toEqual([401, 'REFRESH_TOKEN_INVALID']);
  });

  it('un 503 de signature n’écrit ni refus audité ni révocation ni usage de la grâce', async () => {
    const t = await enrolled();
    const auditsBefore = await audits(t);
    for (let i = 0; i < 3; i += 1) {
      world.kms.failNext('sign');
      expect((await refresh(t)).status).toBe(503);
    }
    expect(await audits(t)).toBe(auditsBefore);
    const row = await rowOf(t.refreshToken);
    expect(row).toEqual({ consumed_at: null, revoked_at: null, grace_used_at: null });
    // Trois pannes n'ont pas révoqué la famille ni usé d'essai : l'échange passe ensuite.
    expect((await refresh(t)).status).toBe(200);
  });

  it('délai dépassé (KMS lent) : même 503, jeton de renouvellement intact', async () => {
    const t = await enrolled();
    current.signer = slow.signer;
    try {
      const res = await refresh(t);
      expect([res.status, res.body.code]).toEqual([503, 'SERVICE_UNAVAILABLE']);
      expect(res.headers['retry-after']).toBe('5');
    } finally {
      current.signer = world.signer;
    }
    expect(await rowOf(t.refreshToken)).toEqual({
      consumed_at: null,
      revoked_at: null,
      grace_used_at: null,
    });
    await pause(450); // laisse retomber la signature tardive de KMS
    expect((await refresh(t)).status).toBe(200);
  });

  it('une erreur de clé de KMS n’est pas rendue en 503 (500) et ne consomme rien', async () => {
    const t = await enrolled();
    await world.kms.disableKey(world.refs[1]!);
    try {
      expect((await refresh(t)).status).toBe(500);
    } finally {
      // FakeKms ne réactive pas une clé : on reconstruit un signataire sur un nouveau monde pour la suite.
      world = await signerWorld({ count: 2, activeIndex: 1 });
      current.signer = world.signer;
      accepted.map = new Map(world.signer.publicJwks());
    }
    expect((await rowOf(t.refreshToken)).consumed_at).toBeNull();
  });

  it('rotation : le jeton de A reste accepté quand B est active, refusé quand A sort du JWKS', async () => {
    const t = await enrolled();
    // Signataire dont A est la clé active (même FakeKms, même JWKS), pour émettre un jeton de A.
    const config = { ...world.config, deviceTokenKeyRef: world.refs[0]! };
    const partsA = createDeviceKeysParts(config, world.kms);
    partsA.state.status = 'READY';
    const signerA = new KmsTokenSigner(
      partsA.keys,
      readTokenJwks(world.jwks.file, world.jwks.kids[0]!),
    );
    t.token = (
      await new DeviceTokenService(signerA, TOKEN_CONFIG, signerA).issue({
        deviceId: t.deviceId,
        operatorId: t.operatorId,
        serial: t.serial,
        eventId: t.eventId,
        signingSpki: t.signing.spki,
        familyId: t.familyId,
      })
    ).token;
    expect(decodeProtectedHeader(t.token).kid).toBe(world.jwks.kids[0]);
    expect(await guarded(t)).toBe(400);
    const full = accepted.map;
    accepted.map = new Map([[world.jwks.kids[1]!, full.get(world.jwks.kids[1]!)!]]);
    try {
      expect(await guarded(t)).toBe(401);
    } finally {
      accepted.map = full;
    }
    expect(await guarded(t)).toBe(400);
  });
});
