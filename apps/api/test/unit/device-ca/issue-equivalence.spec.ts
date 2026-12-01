// Équivalence d'émission (mission 12b-2, WP03, FR-002, research R-03) : la nouvelle voie (TBS construit par
// `@peculiar/asn1-x509`, signé par un signataire abstrait) émet EXACTEMENT les mêmes champs que l'ancienne voie
// (`X509CertificateGenerator.create` avec une clé WebCrypto). L'ancienne voie a disparu de `src/` : son corps est
// COPIÉ ici comme référence figée. Même série, même `now`, même CSR ; seule la signature diffère.
import 'reflect-metadata';
import { webcrypto } from 'node:crypto';
import { AsnConvert } from '@peculiar/asn1-schema';
import { Certificate } from '@peculiar/asn1-x509';
import * as x509 from '@peculiar/x509';
import { issueDeviceCertificate, randomSerial } from '../../../src/device-ca/device-ca.port';
import { joseToDer } from '../../../src/device-keys/ecdsa-der';

x509.cryptoProvider.set(webcrypto as never);

const EC_P256 = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const ECDSA_SHA256 = { name: 'ECDSA', hash: 'SHA-256' } as const;
const DAY = 86_400_000;
const SUBJECT = {
  deviceId: '0b6f2a54-3d1e-4c7a-9f3b-1a2b3c4d5e6f',
  operatorId: '7c1d9e20-5a4b-4f6c-8d2e-9a8b7c6d5e4f',
};
const NOW = new Date('2026-11-30T12:00:00.000Z');

/** Référence figée : corps de l'ancien `issueDeviceCertificate` (avant WP03). */
async function legacyIssue(
  authority: { cert: x509.X509Certificate; signingKey: webcrypto.CryptoKey },
  csr: x509.Pkcs10CertificateRequest,
  notAfter: Date,
  now: Date,
  serial: string,
): Promise<x509.X509Certificate> {
  return x509.X509CertificateGenerator.create({
    serialNumber: serial,
    subject: [{ CN: [SUBJECT.deviceId] }, { O: [SUBJECT.operatorId] }],
    issuer: authority.cert.subjectName,
    notBefore: new Date(now.getTime() - 5 * 60_000),
    notAfter,
    signingAlgorithm: ECDSA_SHA256,
    publicKey: csr.publicKey,
    signingKey: authority.signingKey,
    extensions: [
      new x509.BasicConstraintsExtension(false, undefined, true),
      new x509.KeyUsagesExtension(x509.KeyUsageFlags.digitalSignature, true),
      new x509.ExtendedKeyUsageExtension([x509.ExtendedKeyUsage.clientAuth], false),
      await x509.AuthorityKeyIdentifierExtension.create(authority.cert, false),
      await x509.SubjectKeyIdentifierExtension.create(csr.publicKey, false),
    ],
  });
}

async function setup() {
  const caKeys = await webcrypto.subtle.generateKey(EC_P256, true, ['sign', 'verify']);
  const cert = await x509.X509CertificateGenerator.createSelfSigned({
    serialNumber: '0a0b0c0d0e0f',
    name: 'CN=Autorite d’équivalence, O=Test',
    keys: caKeys,
    signingAlgorithm: ECDSA_SHA256,
    notBefore: new Date(NOW.getTime() - DAY),
    notAfter: new Date(NOW.getTime() + 4000 * DAY),
    extensions: [new x509.BasicConstraintsExtension(true, 0, true)],
  });
  const sign = async (tbs: Uint8Array) =>
    joseToDer(Buffer.from(await webcrypto.subtle.sign(ECDSA_SHA256, caKeys.privateKey, tbs)));
  const deviceKeys = await webcrypto.subtle.generateKey(EC_P256, true, ['sign', 'verify']);
  const csr = await x509.Pkcs10CertificateRequestGenerator.create({
    name: 'CN=autre-sujet, O=autre-operateur',
    keys: deviceKeys,
    signingAlgorithm: ECDSA_SHA256,
    // Extensions demandées par le CSR : ignorées par les deux voies.
    extensions: [new x509.BasicConstraintsExtension(true, 3, true)],
  });
  return { caKeys, cert, sign, csr };
}

const parse = (der: ArrayBuffer) => AsnConvert.parse(der, Certificate);
const hex = (value: ArrayBuffer): string => Buffer.from(value).toString('hex');

/** Tous les champs du TBS, hors signature (valeur) : sous forme comparable octet par octet. */
function fields(der: ArrayBuffer) {
  const { tbsCertificate: tbs, signatureAlgorithm } = parse(der);
  return {
    version: tbs.version,
    serial: hex(tbs.serialNumber),
    tbsAlgorithm: [tbs.signature.algorithm, tbs.signature.parameters ?? null],
    certAlgorithm: [signatureAlgorithm.algorithm, signatureAlgorithm.parameters ?? null],
    issuer: hex(AsnConvert.serialize(tbs.issuer)),
    subject: hex(AsnConvert.serialize(tbs.subject)),
    validity: hex(AsnConvert.serialize(tbs.validity)),
    spki: hex(AsnConvert.serialize(tbs.subjectPublicKeyInfo)),
    extensions: (tbs.extensions ?? []).map((e) => ({
      oid: e.extnID,
      critical: e.critical,
      value: hex(e.extnValue.buffer),
    })),
    uniqueIds: [tbs.issuerUniqueID ?? null, tbs.subjectUniqueID ?? null],
  };
}

describe('issueDeviceCertificate : équivalence avec l’ancienne voie (FR-002)', () => {
  it.each([
    ['échéance dans un an (UTCTime)', 365 * DAY],
    ['échéance après 2049 (GeneralizedTime)', 8000 * DAY],
  ])('champ par champ, hors signature : %s', async (_label, span) => {
    const { caKeys, cert, sign, csr } = await setup();
    const notAfter = new Date(NOW.getTime() + span);
    const bytes = new Uint8Array(16).fill(0x9c); // premier octet ≥ 0x80 : le préfixe 0x01 fixe les 17 octets
    const random = () => bytes;
    const serial = randomSerial(random);
    const legacy = await legacyIssue(
      { cert, signingKey: caKeys.privateKey },
      csr,
      notAfter,
      NOW,
      serial,
    );
    const issued = await issueDeviceCertificate(
      { cert, sign },
      csr,
      SUBJECT,
      notAfter,
      NOW,
      random,
    );
    const current = new x509.X509Certificate(issued.pem);
    expect(fields(current.rawData)).toEqual(fields(legacy.rawData));
    // Le TBS entier est identique : aucun octet n'a dérivé.
    expect(hex(AsnConvert.serialize(parse(current.rawData).tbsCertificate))).toBe(
      hex(AsnConvert.serialize(parse(legacy.rawData).tbsCertificate)),
    );
  });

  it('les règles nommées : OID sans NULL, deux RDN, extensions ordonnées, rien du CSR', async () => {
    const { cert, sign, csr } = await setup();
    const issued = await issueDeviceCertificate(
      { cert, sign },
      csr,
      SUBJECT,
      new Date(NOW.getTime() + 365 * DAY),
      NOW,
    );
    const f = fields(new x509.X509Certificate(issued.pem).rawData);
    expect(f.tbsAlgorithm).toEqual(['1.2.840.10045.4.3.2', null]);
    expect(f.certAlgorithm).toEqual(['1.2.840.10045.4.3.2', null]);
    expect(f.extensions.map((e) => [e.oid, e.critical])).toEqual([
      ['2.5.29.19', true], // BasicConstraints cA=false
      ['2.5.29.15', true], // KeyUsage digitalSignature
      ['2.5.29.37', false], // ExtendedKeyUsage clientAuth
      ['2.5.29.35', false], // AuthorityKeyIdentifier
      ['2.5.29.14', false], // SubjectKeyIdentifier
    ]);
    expect(f.extensions[0]!.value).toBe('3000'); // SEQUENCE vide : cA=false, pas de pathLen
    const parsed = new x509.X509Certificate(issued.pem);
    expect(parsed.subject).toBe(`CN=${SUBJECT.deviceId}, O=${SUBJECT.operatorId}`);
    expect(parsed.notBefore.getTime()).toBe(NOW.getTime() - 5 * 60_000);
    expect(parsed.serialNumber).toMatch(/^01[0-9a-f]{32}$/);
  });
});
