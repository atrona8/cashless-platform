// Enrôlement avec l'autorité RÉELLE sur `FakeKms` (mission 12b-2, WP03, T014 et T015) : certificat émis sous
// l'autorité active d'un faisceau de deux, échéance bornée, 503 + Retry-After sans consommer le code (à la signature
// du certificat comme à celle du jeton), délai dépassé, NFR-003. Le signataire de jetons reste le faux.
import 'reflect-metadata';
import { webcrypto, X509Certificate } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHmac } from 'node:crypto';
import * as x509 from '@peculiar/x509';
import { createAttestationVerifier } from '../../../src/attestation/attestation.module';
import { loadConfig, type AppConfig } from '../../../src/config/config';
import { KmsDeviceCa } from '../../../src/device-ca/kms-device-ca';
import {
  createDeviceKeysParts,
  type DeviceKeysConfig,
} from '../../../src/device-keys/device-keys.module';
import {
  DeviceKeysUnavailableError,
  type DeviceSigningKeys,
} from '../../../src/device-keys/device-signing-keys';
import { readAuthorityBundle } from '../../../src/device-keys/public-keys';
import { FakeKms } from '../../../src/kms/fake-kms';
import { ATTESTATION_VERIFIER, DEVICE_CA, TOKEN_SIGNER } from '../../../src/security/port-tokens';
import { startHttpsApp, type HttpsTestApp } from '../../support/app';
import { createAndroidTestPki, type AndroidTestPki } from '../../support/attestation/android';
import { createIosTestPki, type IosTestPki } from '../../support/attestation/ios';
import { makeAuthorityBundle } from '../../support/device-keys-fixtures';
import { createMediaWorld, ownerRows, type MediaWorld } from '../../support/media-fixtures';
import {
  createEnrollmentCode,
  postJson,
  TestTerminal,
  type RouteServer,
} from '../../support/test-terminal';

x509.cryptoProvider.set(webcrypto as never);

const DELAY_MS = 50;

describe('enrôlement avec l’autorité KMS (WP03)', () => {
  let w: MediaWorld;
  let api: HttpsTestApp;
  let server: RouteServer;
  let androidPki: AndroidTestPki;
  let iosPki: IosTestPki;
  let dir: string;
  let kms: FakeKms;
  let keys: DeviceSigningKeys;
  let authorities: ReturnType<typeof readAuthorityBundle>;
  let codeKey: Buffer;
  let tokenFailures = 0;
  let signDelayMs = 0;
  let address = 1;
  let pems: { all: string[]; active: string };
  let issuedNotAfter: Date | null = null;

  const post = (body: unknown) =>
    postJson(server, '/device-enrollments', body, {
      'x-forwarded-for': `198.18.${address >> 8}.${address & 255}`,
    });
  const hashOf = (code: string) =>
    createHmac('sha256', codeKey).update(code.replace(/-/g, '')).digest();
  const usedAt = async (code: string) =>
    (
      await ownerRows<{ used_at: Date | null }>(
        'SELECT used_at FROM device_enrollment_code WHERE code_hash = $1',
        [hashOf(code)],
      )
    )[0]!.used_at;
  const attempts = async (code: string) =>
    ownerRows('SELECT 1 FROM device_enrollment_attempt WHERE code_hash = $1', [hashOf(code)]);
  const newCode = () =>
    createEnrollmentCode(server, w.operatorAdminA.token, { event_id: w.ids.eventA });
  const enroll = async (terminal: TestTerminal, code: string) => {
    address += 1;
    const res = await post(await terminal.enrollmentBody(code, { androidPki, iosPki }));
    if (res.status === 201) terminal.adopt(res.body);
    return res;
  };

  beforeAll(async () => {
    w = await createMediaWorld();
    androidPki = await createAndroidTestPki();
    iosPki = await createIosTestPki();
    dir = mkdtempSync(join(tmpdir(), 'cashless-enrollment-kms-'));
    const androidRoots = join(dir, 'android.pem');
    const iosRoot = join(dir, 'ios.pem');
    writeFileSync(androidRoots, androidPki.rootPem);
    writeFileSync(iosRoot, iosPki.rootPem);
    const config = loadConfig();
    codeKey = config.enrollmentCodeHmacKey;
    const verifier = createAttestationVerifier(
      {
        ...config,
        androidAttestationRoots: androidRoots,
        iosAppAttestRoot: iosRoot,
        iosAppAttestEnvironment: 'production',
      },
      { revocationSource: async () => ({ entries: {} }) },
    );
    kms = new FakeKms();
    const bundle = await makeAuthorityBundle(2, { kms });
    const keysConfig: DeviceKeysConfig = {
      production: false,
      externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
      deviceCaKeyRef: bundle.signers[0]!.kmsRef!,
      deviceTokenKeyRef: await kms.createKey('ECC_NIST_P256'),
      deviceKeysKmsTimeoutMs: 800,
    };
    // KMS lent à la demande : le délai est DANS l'appel borné par le signataire lié.
    const slowKms = {
      sign: async (ref: string, message: Uint8Array) => {
        if (signDelayMs > 0) await new Promise((r) => setTimeout(r, signDelayMs));
        return kms.sign(ref, message);
      },
      publicKey: (ref: string) => kms.publicKey(ref),
    };
    const parts = createDeviceKeysParts(keysConfig, slowKms);
    parts.state.status = 'READY';
    keys = parts.keys;
    authorities = readAuthorityBundle(bundle.file, bundle.activeSha256);
    const ca = new KmsDeviceCa(keys, authorities);
    // Port enveloppe : mêmes émissions, mais faisceau et échéance observables (FR-012, par le service).
    pems = { all: ca.caCertificatesPem(), active: ca.activeCaCertificatePem() };
    const port = {
      isFake: false,
      service: 'device-ca' as const,
      issue: (csr: x509.Pkcs10CertificateRequest, subject: never, notAfter: Date) => {
        issuedNotAfter = notAfter;
        return ca.issue(csr, subject, notAfter);
      },
      caCertificatesPem: () => pems.all,
      activeCaCertificatePem: () => pems.active,
    };
    // Signataire de jetons : le faux du processus, avec une panne à la demande (WP04 est parallèle).
    api = await startHttpsApp(undefined, {
      identity: w.idp,
      overrides: [
        { provide: ATTESTATION_VERIFIER, useValue: verifier },
        { provide: DEVICE_CA, useValue: port },
      ],
      trustProxyHops: 1,
    });
    // Enveloppe du signataire de jetons déjà construit.
    const tokenSigner = api.app.get(TOKEN_SIGNER, { strict: false }) as {
      sign(claims: unknown): Promise<string>;
    };
    const realSign = tokenSigner.sign.bind(tokenSigner);
    tokenSigner.sign = async (claims) => {
      if (tokenFailures > 0) {
        tokenFailures -= 1;
        throw new DeviceKeysUnavailableError();
      }
      return realSign(claims);
    };
    server = { baseUrl: api.baseUrl, serverCaPem: api.tls.serverCaPem };
  }, 60_000);

  afterAll(async () => {
    await api?.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('enrôlement complet : certificat sous l’autorité ACTIVE, échéance bornée par elle', async () => {
    const terminal = new TestTerminal('ANDROID');
    const res = await enroll(terminal, await newCode());
    expect(res.status).toBe(201);
    const cert = new x509.X509Certificate(String(res.body.certificate_pem));
    const [active, retired] = authorities;
    expect(await cert.verify({ publicKey: active!.cert, signatureOnly: true })).toBe(true);
    expect(await cert.verify({ publicKey: retired!.cert, signatureOnly: true })).toBe(false);
    expect(cert.subject).toBe(`CN=${terminal.deviceId}, O=${w.ops.a}`);
    expect(cert.serialNumber).toMatch(/^01[0-9a-f]{32}$/);
    expect(cert.getExtensions(x509.BasicConstraintsExtension)[0]!.ca).toBe(false);
    const wanted = Date.now() + loadConfig().deviceCertValidityDays * 86_400_000;
    const end = Date.parse(new X509Certificate(active!.pem).validTo);
    expect(cert.notAfter.getTime()).toBeLessThanOrEqual(Math.min(wanted, end) + 1000);
    // Le faisceau complet reste celui du TLS : l'autorité retirée n'en sort pas.
    expect(new KmsDeviceCa(keys, authorities).caCertificatesPem()).toHaveLength(2);
  });

  it('KMS indisponible à la signature du certificat : 503, Retry-After 5, même code réutilisable', async () => {
    const code = await newCode();
    kms.failNext('sign');
    const before = (await attempts(code)).length;
    const failed = await enroll(new TestTerminal('ANDROID'), code);
    expect(failed.status).toBe(503);
    expect(failed.body.code).toBe('SERVICE_UNAVAILABLE');
    expect(failed.headers['retry-after']).toBe('5');
    expect(await usedAt(code)).toBeNull();
    expect((await attempts(code)).length).toBe(before);
    expect((await enroll(new TestTerminal('ANDROID'), code)).status).toBe(201);
    expect(await usedAt(code)).not.toBeNull();
  });

  it('indisponibilité à la signature du jeton (dans la transaction) : 503, rien consommé', async () => {
    const code = await newCode();
    const terminal = new TestTerminal('ANDROID');
    tokenFailures = 1;
    const failed = await enroll(terminal, code);
    expect(failed.status).toBe(503);
    expect(failed.headers['retry-after']).toBe('5');
    expect(await usedAt(code)).toBeNull();
    expect(
      await ownerRows('SELECT 1 FROM device WHERE serial = $1', [terminal.serial]),
    ).toHaveLength(0);
    expect((await attempts(code)).length).toBe(0);
    expect((await enroll(terminal, code)).status).toBe(201);
  });

  it('KMS plus lent que le délai : 503, code réutilisable', async () => {
    const code = await newCode();
    signDelayMs = 3000; // délai de la configuration de test : 800 ms
    const failed = await enroll(new TestTerminal('ANDROID'), code);
    signDelayMs = 0;
    expect(failed.status).toBe(503);
    expect(await usedAt(code)).toBeNull();
    expect((await enroll(new TestTerminal('ANDROID'), code)).status).toBe(201);
  }, 30_000);

  it('NFR-003 : KMS à 50 ms, p95 < 1 s (100 émissions, puis 20 enrôlements complets)', async () => {
    signDelayMs = DELAY_MS;
    try {
      const ca = new KmsDeviceCa(keys, authorities);
      const subject = { deviceId: w.ids.eventA, operatorId: w.ops.a };
      const csr = new x509.Pkcs10CertificateRequest(await new TestTerminal().csrPem());
      const issue: number[] = [];
      for (let i = 0; i < 100; i += 1) {
        const t = performance.now();
        await ca.issue(csr, subject, new Date(Date.now() + 86_400_000));
        issue.push(performance.now() - t);
      }
      const full: number[] = [];
      for (let i = 0; i < 20; i += 1) {
        const code = await newCode();
        const t = performance.now();
        expect((await enroll(new TestTerminal('ANDROID'), code)).status).toBe(201);
        full.push(performance.now() - t);
      }
      const p95 = (v: number[]) => [...v].sort((a, b) => a - b)[Math.ceil(v.length * 0.95) - 1]!;
      expect(p95(issue)).toBeLessThan(1000);
      expect(p95(full)).toBeLessThan(1000);
    } finally {
      signDelayMs = 0;
    }
  }, 120_000);

  it('FR-012 par le service : échéance bornée par l’autorité ACTIVE, jamais par une retirée', async () => {
    const DAY = 86_400_000;
    const authority = async (days: number, name: string): Promise<string> => {
      const keys = await webcrypto.subtle.generateKey(
        { name: 'ECDSA', namedCurve: 'P-256' },
        true,
        ['sign', 'verify'],
      );
      return (
        await x509.X509CertificateGenerator.createSelfSigned({
          name,
          keys,
          signingAlgorithm: { name: 'ECDSA', hash: 'SHA-256' },
          notBefore: new Date(Date.now() - DAY),
          notAfter: new Date(Date.now() + days * DAY),
          extensions: [new x509.BasicConstraintsExtension(true, 0, true)],
        })
      ).toString('pem');
    };
    const saved = pems;
    const validity = loadConfig().deviceCertValidityDays;
    try {
      // Active lointaine + retirée proche : la retirée ne raccourcit pas.
      const far = await authority(3650, 'CN=Active lointaine');
      const near = await authority(10, 'CN=Retiree proche');
      pems = { all: [far, near], active: far };
      expect((await enroll(new TestTerminal('ANDROID'), await newCode())).status).toBe(201);
      expect(Math.abs(issuedNotAfter!.getTime() - (Date.now() + validity * DAY))).toBeLessThan(
        60_000,
      );
      // Active proche + retirée lointaine : fin de l'active, la retirée ne prolonge pas.
      const activeNear = await authority(100, 'CN=Active proche');
      pems = { all: [near, activeNear, far], active: activeNear };
      expect((await enroll(new TestTerminal('ANDROID'), await newCode())).status).toBe(201);
      expect(issuedNotAfter!.getTime()).toBe(Date.parse(new X509Certificate(activeNear).validTo));
    } finally {
      pems = saved;
    }
  });
});
