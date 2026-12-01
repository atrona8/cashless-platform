// Recouvrement de bout en bout (mission 12b-2, WP06, T027 ; FR-006, FR-007, FR-008, FR-012, SC-003). L'API publique est
// démarrée en mode `real` (modules de production, contrôle de démarrage compris) contre le faux serveur KMS LOCAL : les
// clés vivent dans ce serveur, aucune clé privée n'est écrite dans un fichier, aucun réseau. Une rotation = un nouveau
// démarrage avec un faisceau et un JWKS plus larges et une autre clé active ; la base, elle, ne change pas.
// Base `cashless_wp06`. Chaque cas a sa mutation (voir le compte rendu de lot).
import 'reflect-metadata';
import { createHash, sign as cryptoSign } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as x509 from '@peculiar/x509';
import { decodeProtectedHeader } from 'jose';
import { APP_CONFIG, loadConfig, type AppConfig } from '../../../src/config/config';
import {
  createSelfSignedAuthority,
  type DeviceCaPort,
} from '../../../src/device-ca/device-ca.port';
import { DeviceTokenService } from '../../../src/device-tokens/device-token.service';
import { certificateNotAfter } from '../../../src/devices/enrollment/enrollment.service';
import { DEVICE_CA } from '../../../src/security/port-tokens';
import { startHttpsApp, type HttpsTestApp } from '../../support/app';
import { withOwner } from '../../support/db';
import { publicJwkOf, writeBundle, writeJwks } from '../../support/device-keys-fixtures';
import {
  FAKE_AWS_CREDENTIALS,
  startFakeKms,
  type FakeKmsKey,
  type FakeKmsServer,
} from '../../support/fake-servers/kms';
import { createMediaWorld, type MediaWorld } from '../../support/media-fixtures';
import { testTls } from '../../support/tls';
import { TestTerminal } from '../../support/test-terminal';

const DAY = 86_400_000;

interface Authority {
  key: FakeKmsKey;
  cert: x509.X509Certificate;
  sha256: string;
}
interface TokenKey {
  key: FakeKmsKey;
  jwk: ReturnType<typeof publicJwkOf>;
}
interface Setup {
  /** Autorités du faisceau, et l'active (la clé KMS de l'active signe). */
  authorities: Authority[];
  activeAuthority: Authority;
  tokenKeys: TokenKey[];
  activeToken: TokenKey;
  /** Références de clé posées au processus (par défaut : celles des actives). */
  caRef?: string;
  tokenRef?: string;
}

describe('rotation de l’autorité et des clés de jetons, de bout en bout (WP06)', () => {
  let w: MediaWorld;
  let kms: FakeKmsServer;
  let dir: string;
  let A: Authority; // autorité d'origine, longue (retirée après la rotation)
  let B: Authority; // nouvelle autorité, plus courte (FR-012)
  let K1: TokenKey;
  let K2: TokenKey;
  let t1: TestTerminal; // enrôlé sous A, jeton signé par K1
  let saved: Record<string, string | undefined>;

  const spkiOf = (key: FakeKmsKey) =>
    key.publicKey!.export({ type: 'spki', format: 'der' }) as Buffer;

  async function newAuthority(name: string, days: number): Promise<Authority> {
    const key = kms.addKey('ECC_NIST_P256');
    const cert = await createSelfSignedAuthority(
      async (tbs) => cryptoSign('sha256', tbs, { key: key.privateKey!, dsaEncoding: 'der' }),
      spkiOf(key),
      name,
      new Date(Date.now() + days * DAY),
    );
    const sha256 = createHash('sha256').update(Buffer.from(cert.rawData)).digest('hex');
    return { key, cert, sha256 };
  }
  function newTokenKey(): TokenKey {
    const key = kms.addKey('ECC_NIST_P256');
    return { key, jwk: publicJwkOf(spkiOf(key)) };
  }

  /** Démarre l'API publique en `real` avec ce matériel public (refus de démarrer : la promesse est rejetée). */
  async function boot(setup: Setup): Promise<HttpsTestApp> {
    const tls = await testTls();
    const bundle = writeBundle(
      dir,
      setup.authorities.map((a) => a.cert.toString('pem')),
    );
    const jwks = writeJwks(dir, { keys: setup.tokenKeys.map((k) => k.jwk) });
    const config: AppConfig = loadConfig({
      ...process.env,
      TLS_CERT_FILE: tls.tlsCertFile,
      TLS_KEY_FILE: tls.tlsKeyFile,
      DEVICE_KEYS: 'real',
      DEVICE_CA_CERT_FILE: bundle,
      DEVICE_CA_ACTIVE_CERT_SHA256: setup.activeAuthority.sha256,
      DEVICE_CA_KEY_REF: setup.caRef ?? setup.activeAuthority.key.arn,
      DEVICE_TOKEN_PUBLIC_KEYS_FILE: jwks,
      DEVICE_TOKEN_ACTIVE_KID: setup.activeToken.jwk.kid!,
      DEVICE_TOKEN_KEY_REF: setup.tokenRef ?? setup.activeToken.key.arn,
      AWS_ENDPOINT_URL: kms.url,
      DEVICE_CA_FAKE_KEY_FILE: undefined,
    });
    return startHttpsApp(undefined, {
      identity: w.idp,
      overrides: [{ provide: APP_CONFIG, useValue: config }],
    });
  }

  const enrol = async (api: HttpsTestApp): Promise<TestTerminal> => {
    const ca = api.app.get<DeviceCaPort>(DEVICE_CA, { strict: false });
    const t = await withOwner((db) =>
      new TestTerminal().enroll(db, { operatorId: w.ops.a, eventId: w.ids.eventA, ca }),
    );
    await t.issueToken(api.app.get(DeviceTokenService, { strict: false }));
    return t;
  };

  /** `POST /taps` à corps vide : 400 si certificat ET jeton sont acceptés ; 401 (ou coupure TLS : 0) sinon. */
  const guarded = async (api: HttpsTestApp, t: TestTerminal): Promise<number> => {
    try {
      return (
        await t.request(api.baseUrl, api.tls.serverCaPem, {
          method: 'POST',
          path: '/taps',
          body: {},
        })
      ).status;
    } catch {
      return 0;
    }
  };

  const signedBy = (from: number): string[] =>
    kms.calls
      .slice(from)
      .filter((call) => call.operation === 'Sign')
      .map((call) => String(call.body.KeyId));

  const withApp = async (setup: Setup, run: (api: HttpsTestApp) => Promise<void>) => {
    const api = await boot(setup);
    try {
      await run(api);
    } finally {
      await api.close();
    }
  };

  beforeAll(async () => {
    saved = {
      AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
      AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
    };
    process.env.AWS_ACCESS_KEY_ID = FAKE_AWS_CREDENTIALS.accessKeyId;
    process.env.AWS_SECRET_ACCESS_KEY = FAKE_AWS_CREDENTIALS.secretAccessKey;
    dir = mkdtempSync(join(tmpdir(), 'cashless-rotation-'));
    w = await createMediaWorld();
    kms = await startFakeKms();
    A = await newAuthority('CN=Autorite A', 1000);
    B = await newAuthority('CN=Autorite B', 200);
    K1 = newTokenKey();
    K2 = newTokenKey();
    // Avant la rotation : autorité A, clé de jetons K1.
    await withApp(
      { authorities: [A], activeAuthority: A, tokenKeys: [K1], activeToken: K1 },
      async (api) => {
        t1 = await enrol(api);
        expect(await guarded(api, t1)).toBe(400);
      },
    );
  }, 120_000);

  afterAll(async () => {
    await kms?.close();
    rmSync(dir, { recursive: true, force: true });
    for (const [key, value] of Object.entries(saved))
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
  });

  it('1. autorité : le certificat signé sous A est accepté après le passage à B ; les nouveaux le sont sous B, bornés par B', async () => {
    await withApp(
      { authorities: [A, B], activeAuthority: B, tokenKeys: [K1], activeToken: K1 },
      async (api) => {
        // Certificat de A : toujours authentifié (faisceau complet dans `ca`), jeton inchangé.
        expect(await guarded(api, t1)).toBe(400);
        const t2 = await enrol(api);
        const cert = new x509.X509Certificate(t2.certificatePem);
        expect(await cert.verify({ publicKey: B.cert, signatureOnly: true })).toBe(true);
        expect(await cert.verify({ publicKey: A.cert, signatureOnly: true })).toBe(false);
        expect(await guarded(api, t2)).toBe(400);
        // FR-012 : l'échéance se calcule sur l'autorité ACTIVE (B, 200 jours), pas sur A (1000 jours).
        const ca = api.app.get<DeviceCaPort>(DEVICE_CA, { strict: false });
        expect(ca.caCertificatesPem()).toHaveLength(2);
        const end = certificateNotAfter(new Date(), 365, [ca.activeCaCertificatePem()]);
        expect(Math.abs(end.getTime() - B.cert.notAfter.getTime())).toBeLessThan(2000);
        expect(end.getTime()).toBeLessThan(Date.now() + 365 * DAY);
      },
    );
  }, 60_000);

  it('2. jetons : le jeton K1 est accepté après le passage à K2 ; les nouveaux portent le kid de K2', async () => {
    await withApp(
      { authorities: [A], activeAuthority: A, tokenKeys: [K1, K2], activeToken: K2 },
      async (api) => {
        expect(await guarded(api, t1)).toBe(400); // jeton K1, K1 encore dans le JWKS
        expect(decodeProtectedHeader(t1.token).kid).toBe(K1.jwk.kid);
        const t3 = await enrol(api);
        expect(decodeProtectedHeader(t3.token).kid).toBe(K2.jwk.kid);
        expect(await guarded(api, t3)).toBe(400);
      },
    );
  }, 60_000);

  it('3. clé retirée : après le passage, aucune signature ne vise A ni K1 ; une référence retirée posée en active est refusée au démarrage', async () => {
    const setup: Setup = {
      authorities: [A, B],
      activeAuthority: B,
      tokenKeys: [K1, K2],
      activeToken: K2,
    };
    await withApp(setup, async (api) => {
      const from = kms.calls.length;
      await enrol(api); // un certificat (clé de B) et un jeton (clé de K2)
      const refs = new Set(signedBy(from));
      expect(refs).toEqual(new Set([B.key.arn, K2.key.arn]));
      expect(refs.has(A.key.arn)).toBe(false);
      expect(refs.has(K1.key.arn)).toBe(false);
    });
    // FR-008 : l'autorité active est B, mais la référence posée est celle de A (retirée) : démarrage refusé.
    await expect(boot({ ...setup, caRef: A.key.arn })).rejects.toThrow(/DEVICE_CA_KEY_REF/);
    // Idem pour les jetons : active K2, référence de K1.
    await expect(boot({ ...setup, tokenRef: K1.key.arn })).rejects.toThrow(/DEVICE_TOKEN_KEY_REF/);
  }, 90_000);

  it('4. sortie de liste : sans A dans le faisceau, le certificat de A est refusé ; sans K1 dans le JWKS, le jeton K1 est refusé', async () => {
    await withApp(
      { authorities: [B], activeAuthority: B, tokenKeys: [K1, K2], activeToken: K2 },
      async (api) => {
        expect(await guarded(api, t1)).not.toBe(400); // 401 ou coupure TLS : jamais accepté
      },
    );
    await withApp(
      { authorities: [A, B], activeAuthority: B, tokenKeys: [K2], activeToken: K2 },
      async (api) => {
        // Le certificat de A passe encore le TLS : seul le jeton (kid K1 hors JWKS) est refusé, avec 401.
        expect(await guarded(api, t1)).toBe(401);
      },
    );
  }, 90_000);
});
