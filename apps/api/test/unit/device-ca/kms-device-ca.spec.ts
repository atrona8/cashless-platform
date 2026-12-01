// Autorité réelle des terminaux sur `FakeKms` (mission 12b-2, WP03) : émission vérifiée avant remise, aucun appel à
// KMS avant `csr.verify()`, autorité active expirée, garde de production, auto-signature (WP07).
import 'reflect-metadata';
import { webcrypto } from 'node:crypto';
import * as x509 from '@peculiar/x509';
import { createDeviceCa } from '../../../src/device-ca/device-ca.module';
import { createSelfSignedAuthority, DeviceCsrError } from '../../../src/device-ca/device-ca.port';
import { KmsDeviceCa } from '../../../src/device-ca/kms-device-ca';
import {
  createDeviceKeysParts,
  type DeviceKeysConfig,
} from '../../../src/device-keys/device-keys.module';
import { readAuthorityBundle } from '../../../src/device-keys/public-keys';
import { FakeKms } from '../../../src/kms/fake-kms';
import { FakeInProductionError, UntriedInProductionError } from '../../../src/kms/production-guard';
import {
  authorityVariant,
  makeAuthorityBundle,
  writeBundle,
} from '../../support/device-keys-fixtures';
import type { AppConfig } from '../../../src/config/config';

x509.cryptoProvider.set(webcrypto as never);

const ECDSA_SHA256 = { name: 'ECDSA', hash: 'SHA-256' } as const;
const DAY = 86_400_000;
const SUBJECT = {
  deviceId: '0b6f2a54-3d1e-4c7a-9f3b-1a2b3c4d5e6f',
  operatorId: '7c1d9e20-5a4b-4f6c-8d2e-9a8b7c6d5e4f',
};
const inOneYear = () => new Date(Date.now() + 365 * DAY);

async function csrFor(keys?: webcrypto.CryptoKeyPair, curve: 'P-256' | 'P-384' = 'P-256') {
  const pair =
    keys ??
    (await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: curve }, true, [
      'sign',
      'verify',
    ]));
  return x509.Pkcs10CertificateRequestGenerator.create({
    name: 'CN=terminal-AAAA',
    keys: pair,
    signingAlgorithm: curve === 'P-384' ? { name: 'ECDSA', hash: 'SHA-384' } : ECDSA_SHA256,
  });
}

/** Faisceau de deux autorités dont les clés vivent dans `FakeKms` ; l'active signe via `keys.sign('ca')`. */
async function setup(options: { caRefIndex?: number } = {}) {
  const kms = new FakeKms();
  const bundle = await makeAuthorityBundle(2, { kms });
  const config: DeviceKeysConfig = {
    production: false,
    externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
    deviceCaKeyRef: bundle.signers[options.caRefIndex ?? 0]!.kmsRef!,
    deviceTokenKeyRef: await kms.createKey('ECC_NIST_P256'),
  };
  const parts = createDeviceKeysParts(config, kms);
  parts.state.status = 'READY';
  const authorities = readAuthorityBundle(bundle.file, bundle.activeSha256);
  kms.resetCalls();
  return { kms, bundle, parts, authorities, ca: new KmsDeviceCa(parts.keys, authorities) };
}

describe('KmsDeviceCa', () => {
  it('marques de la garde de production, faisceau et autorité active', async () => {
    const { ca, bundle } = await setup();
    expect(ca.isFake).toBe(false);
    expect(ca.service).toBe('device-ca');
    expect(ca.caCertificatesPem()).toEqual(bundle.authorities.map((a) => a.pem));
    expect(ca.activeCaCertificatePem()).toBe(bundle.authorities[0]!.pem);
  });

  it('le certificat émis se vérifie contre l’autorité active seule, rien d’autre n’y suffit', async () => {
    const { ca, bundle, kms } = await setup();
    const issued = await ca.issue(await csrFor(), SUBJECT, inOneYear());
    const cert = new x509.X509Certificate(issued.pem);
    const [active, retired] = bundle.authorities;
    expect(await cert.verify({ publicKey: active!.cert, signatureOnly: true })).toBe(true);
    expect(await cert.verify({ publicKey: retired!.cert, signatureOnly: true })).toBe(false);
    expect(cert.issuer).toBe(active!.cert.subject);
    expect(kms.calls.sign).toBe(1);
  });

  it('un CSR refusé n’appelle jamais KMS (FR-002) : falsifié, non P-256, sujet invalide', async () => {
    const { ca, kms } = await setup();
    const forged = await csrFor();
    const der = Buffer.from(forged.rawData);
    const at = der.indexOf(Buffer.from('terminal-AAAA'));
    der[at] = der[at]! ^ 0x01;
    const tampered = new x509.Pkcs10CertificateRequest(der);
    await expect(ca.issue(tampered, SUBJECT, inOneYear())).rejects.toThrow(DeviceCsrError);
    await expect(ca.issue(await csrFor(undefined, 'P-384'), SUBJECT, inOneYear())).rejects.toThrow(
      DeviceCsrError,
    );
    await expect(
      ca.issue(await csrFor(), { ...SUBJECT, deviceId: 'x"; DROP' }, inOneYear()),
    ).rejects.toThrow(DeviceCsrError);
    await expect(ca.issue(await csrFor(), SUBJECT, new Date(Date.now() - DAY))).rejects.toThrow(
      /Échéance|échéance/,
    );
    expect(kms.calls.sign).toBe(0);
  });

  it('signé par une clé qui n’est pas celle de l’autorité active : refus local, rien de remis', async () => {
    // KMS lié à la clé de l'autorité RETIRÉE : la signature est valide, mais pas pour l'autorité active.
    const { ca, kms } = await setup({ caRefIndex: 1 });
    await expect(ca.issue(await csrFor(), SUBJECT, inOneYear())).rejects.toThrow(
      /vérification locale/,
    );
    expect(kms.calls.sign).toBe(1);
  });

  it('une signature illisible de KMS est refusée avant remise, sans la reproduire', async () => {
    const { parts, authorities, kms } = await setup();
    const broken = {
      ...parts.keys,
      sign: async () => Buffer.from('0102030405060708', 'hex'),
    };
    const ca = new KmsDeviceCa(broken, authorities);
    const failure = await ca.issue(await csrFor(), SUBJECT, inOneYear()).catch((e: Error) => e);
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toMatch(/vérification locale/);
    expect((failure as Error).message).not.toMatch(/0102030405060708/);
    expect(kms.calls.sign).toBe(0);
  });

  it('autorité active expirée : aucun certificat, aucun appel à KMS (FR-012)', async () => {
    const { parts, bundle, kms } = await setup();
    const expired = await authorityVariant('expired');
    const file = writeBundle(bundle.dir, [expired.pem]);
    const ca = new KmsDeviceCa(parts.keys, readAuthorityBundle(file, expired.sha256));
    await expect(ca.issue(await csrFor(), SUBJECT, inOneYear())).rejects.toThrow(/expirée/);
    expect(kms.calls.sign).toBe(0);
  });

  it('échéance au-delà de l’autorité active : refus, aucun appel à KMS', async () => {
    const { ca, bundle, kms } = await setup();
    const end = bundle.authorities[0]!.cert.notAfter.getTime();
    await expect(ca.issue(await csrFor(), SUBJECT, new Date(end + DAY))).rejects.toThrow(
      /au-delà de l’autorité active/,
    );
    expect(kms.calls.sign).toBe(0);
    // À la limite exacte : accepté.
    const issued = await ca.issue(await csrFor(), SUBJECT, new Date(end));
    expect(issued.notAfter.getTime()).toBeLessThanOrEqual(end);
  });

  it('hors READY : DeviceKeysUnavailableError sans appeler KMS', async () => {
    const { ca, parts, kms } = await setup();
    parts.state.status = 'UNVERIFIED';
    await expect(ca.issue(await csrFor(), SUBJECT, inOneYear())).rejects.toThrow(/indisponibles/);
    expect(kms.calls.sign).toBe(0);
  });

  it('refuse un faisceau sans exactement une autorité active', async () => {
    const { parts, authorities } = await setup();
    expect(
      () =>
        new KmsDeviceCa(
          parts.keys,
          authorities.map((a) => ({ ...a, active: false })),
        ),
    ).toThrow();
    expect(
      () =>
        new KmsDeviceCa(
          parts.keys,
          authorities.map((a) => ({ ...a, active: true })),
        ),
    ).toThrow();
  });
});

describe('createDeviceCa : modes et garde de production', () => {
  async function realConfig(production: boolean) {
    const { bundle, parts, kms } = await setup();
    const config = {
      production,
      externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
      deviceCaCertFile: bundle.file,
      deviceCaFakeKeyFile: null,
      deviceCaActiveCertSha256: bundle.activeSha256,
    };
    return { config, keys: parts.keys, kms };
  }

  it('production + réel non levé : UntriedInProductionError avant toute lecture et tout appel à KMS', async () => {
    const { keys, kms } = await realConfig(true);
    const config = {
      production: true,
      externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
      deviceCaCertFile: '/inexistant/faisceau.pem', // jamais lu
      deviceCaFakeKeyFile: null,
    };
    await expect(createDeviceCa(config, keys)).rejects.toThrow(UntriedInProductionError);
    await expect(createDeviceCa(config, keys, [])).rejects.toThrow(/device-ca/);
    expect(Object.values(kms.calls).every((n) => n === 0)).toBe(true);
  });

  it('production + réel levé : accepté', async () => {
    const { config, keys } = await realConfig(true);
    const ca = await createDeviceCa(config, keys, ['device-ca']);
    expect(ca).toBeInstanceOf(KmsDeviceCa);
  });

  it('hors production, le réel n’est pas soumis à la liste', async () => {
    const { config, keys } = await realConfig(false);
    expect(await createDeviceCa(config, keys)).toBeInstanceOf(KmsDeviceCa);
  });

  it('production + faux (explicite ou mode absent) : FakeInProductionError', async () => {
    const base = { production: true, deviceCaCertFile: null, deviceCaFakeKeyFile: null };
    await expect(createDeviceCa(base)).rejects.toThrow(FakeInProductionError);
    await expect(
      createDeviceCa({
        ...base,
        externalModes: { deviceKeys: 'fake' } as AppConfig['externalModes'],
      }),
    ).rejects.toThrow(FakeInProductionError);
  });

  it('réel : DEVICE_CA_FAKE_KEY_FILE refusé, signataire et réglages exigés', async () => {
    const { config, keys } = await realConfig(false);
    await expect(
      createDeviceCa({ ...config, deviceCaFakeKeyFile: '/clef-fausse.pem' }, keys),
    ).rejects.toThrow(/DEVICE_CA_FAKE_KEY_FILE/);
    await expect(createDeviceCa(config)).rejects.toThrow(/DEVICE_SIGNING_KEYS/);
    await expect(createDeviceCa({ ...config, deviceCaCertFile: null }, keys)).rejects.toThrow(
      /DEVICE_CA_CERT_FILE/,
    );
    await expect(
      createDeviceCa({ ...config, deviceCaActiveCertSha256: null }, keys),
    ).rejects.toThrow(/DEVICE_CA_ACTIVE_CERT_SHA256/);
  });

  it('hors production sans mode : le faux en mémoire, comme avant', async () => {
    const ca = await createDeviceCa({
      production: false,
      deviceCaCertFile: null,
      deviceCaFakeKeyFile: null,
    });
    expect(ca.isFake).toBe(true);
    expect(ca.activeCaCertificatePem()).toBe(ca.caCertificatesPem()[0]);
  });
});

describe('createSelfSignedAuthority (WP07)', () => {
  async function inKms() {
    const kms = new FakeKms();
    const ref = await kms.createKey('ECC_NIST_P256');
    return {
      kms,
      ref,
      spki: await kms.publicKey(ref),
      sign: (tbs: Uint8Array) => kms.sign(ref, tbs),
    };
  }

  it('cA, pathLen=0 critique, keyCertSign|cRLSign critique, SKI, vérifié par sa propre clé', async () => {
    const { spki, sign } = await inKms();
    const notAfter = new Date(Date.now() + 1825 * DAY);
    const cert = await createSelfSignedAuthority(sign, spki, 'Autorite des terminaux', notAfter);
    expect(cert.subject).toBe('CN=Autorite des terminaux');
    expect(cert.issuer).toBe(cert.subject);
    const basic = cert.getExtension(x509.BasicConstraintsExtension)!;
    expect([basic.ca, basic.pathLength, basic.critical]).toEqual([true, 0, true]);
    const usage = cert.getExtension(x509.KeyUsagesExtension)!;
    expect(usage.usages).toBe(x509.KeyUsageFlags.keyCertSign | x509.KeyUsageFlags.cRLSign);
    expect(usage.critical).toBe(true);
    const ski = cert.getExtension(x509.SubjectKeyIdentifierExtension)!;
    expect(ski.keyId).toMatch(/^[0-9a-f]{40}$/);
    expect(await cert.verify({ publicKey: cert, signatureOnly: true })).toBe(true);
    expect(cert.notAfter.getTime()).toBe(Math.floor(notAfter.getTime() / 1000) * 1000);
    // Lisible par le faisceau réel.
    const file = writeBundle((await makeAuthorityBundle(1)).dir, [cert.toString('pem')]);
    expect(readAuthorityBundle(file, null)).toHaveLength(1);
  });

  it('signé par une autre clé que celle du certificat : refus avant remise', async () => {
    const { spki } = await inKms();
    const other = await inKms();
    await expect(
      createSelfSignedAuthority(other.sign, spki, 'Autorite', new Date(Date.now() + DAY)),
    ).rejects.toThrow(/vérification locale/);
  });

  it('échéance passée : refus', async () => {
    const { spki, sign } = await inKms();
    await expect(
      createSelfSignedAuthority(sign, spki, 'Autorite', new Date(Date.now() - DAY)),
    ).rejects.toThrow(/Échéance/);
  });
});
