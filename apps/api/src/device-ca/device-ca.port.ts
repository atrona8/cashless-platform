// Autorité des terminaux (contracts/device-tokens.md « Ports », research R-09 et R-03, plan IC-08) : émet le
// certificat client d'un terminal à partir d'un CSR vérifié. Une seule fonction d'émission sert le faux (clé
// WebCrypto) et l'adaptateur KMS : seule l'étape de signature est abstraite (`authority.sign`).
import 'reflect-metadata'; // requis par @peculiar/x509 (tsyringe)
import { createHash, createPublicKey, webcrypto, type KeyObject } from 'node:crypto';
import { AsnConvert } from '@peculiar/asn1-schema';
import {
  AlgorithmIdentifier,
  Certificate,
  Extension,
  Extensions,
  Name,
  SubjectPublicKeyInfo,
  TBSCertificate,
  Validity,
  Version,
} from '@peculiar/asn1-x509';
import * as x509 from '@peculiar/x509';

export { DEVICE_CA } from '../security/port-tokens';

// Types DOM absents (lib ES2022) : `webcrypto` de Node est le fournisseur attendu.
x509.cryptoProvider.set(webcrypto as never);

/** Demande de certificat PKCS#10, déjà analysée par l'appelant (`new x509.Pkcs10CertificateRequest(pem)`). */
export type Pkcs10 = x509.Pkcs10CertificateRequest;

/** Sujet imposé par le serveur : le sujet demandé par le CSR n'est jamais recopié (R-09). */
export interface DeviceSubject {
  deviceId: string;
  operatorId: string;
}

export interface IssuedDeviceCertificate {
  pem: string;
  /** Empreinte SHA-256 du certificat (DER) : `device.cert_sha256`. */
  sha256: Buffer;
  notAfter: Date;
}

export interface DeviceCaPort {
  readonly isFake?: boolean;
  /** Service externe d'un adaptateur RÉEL : lu par la garde de production (`PRODUCTION_ENABLED_SERVICES`). */
  readonly service?: 'device-ca';
  issue(csr: Pkcs10, subject: DeviceSubject, notAfter: Date): Promise<IssuedDeviceCertificate>;
  /** Faisceau de confiance du TLS mutuel (`httpsOptions.ca`) : autorité active ET retirées, PEM. */
  caCertificatesPem(): string[];
  /** Autorité active seule : elle borne l'échéance des certificats émis (`certificateNotAfter`, FR-012). */
  activeCaCertificatePem(): string;
}

/** Demande de certificat refusée (signature, clé ou sujet invalides) : l'enrôlement la traduit en refus 4xx. */
export class DeviceCsrError extends Error {
  constructor(readonly reason: string) {
    super(`Demande de certificat refusée : ${reason}`);
    this.name = 'DeviceCsrError';
  }
}

const FIVE_MINUTES = 5 * 60_000;
/** Valeurs de sujet admises : identifiants (UUID), jamais un texte libre. */
const IDENTIFIER = /^[0-9A-Za-z-]{1,64}$/;

/** Source d'aléa du numéro de série (injectable pour les tests). */
export type RandomBytes = (length: number) => Uint8Array;

const secureRandom: RandomBytes = (length) => webcrypto.getRandomValues(new Uint8Array(length));

/**
 * Numéro de série : 128 bits aléatoires précédés de l'octet 0x01, en hexadécimal (34 caractères, 17 octets).
 * `@peculiar/x509` lit la chaîne en hexadécimal, supprime les octets nuls de tête et ajoute 0x00 devant un premier
 * octet ≥ 0x80. Sans préfixe, un premier octet aléatoire nul raccourcirait la série (tirage 1 sur 256) et un premier
 * octet ≥ 0x80 l'allongerait. L'octet 0x01 fixe la longueur à 17 octets en DER, garde l'entier positif et conserve
 * les 128 bits aléatoires (RFC 5280 §4.1.2.2 : 20 octets au plus).
 */
export function randomSerial(random: RandomBytes = secureRandom): string {
  const bytes = random(16);
  if (bytes.length !== 16) throw new Error('16 octets aléatoires attendus');
  return `01${Buffer.from(bytes).toString('hex')}`;
}

/** La clé du CSR doit être une clé EC P-256 (spec : clé de signature du terminal, FR-003). */
function assertP256(csr: Pkcs10): void {
  let key: KeyObject;
  try {
    key = createPublicKey({ key: Buffer.from(csr.publicKey.rawData), format: 'der', type: 'spki' });
  } catch {
    throw new DeviceCsrError('clé publique illisible');
  }
  if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails?.namedCurve !== 'prime256v1')
    throw new DeviceCsrError('clé ECDSA P-256 attendue');
}

/** Autorité qui signe : son certificat, et une signature ECDSA DER (X9.62) d'un `TBSCertificate`. */
export interface CertificateAuthority {
  cert: x509.X509Certificate;
  sign(tbs: Uint8Array): Promise<Uint8Array>;
}

/** ecdsa-with-SHA256 (RFC 5758) : sans paramètres, comme `@peculiar/x509` l'écrit pour ECDSA. */
const ECDSA_WITH_SHA256 = '1.2.840.10045.4.3.2';
const EXTRA_BYTE_LIMIT = 0x7f;

/** Série en entier DER positif : même règle que `@peculiar/x509` (zéros de tête retirés, 0x00 devant ≥ 0x80). */
function serialNumberOctets(hex: string): ArrayBuffer {
  const bytes = Buffer.from(hex, 'hex');
  let first = 0;
  while (first < bytes.length - 1 && bytes[first] === 0) first += 1;
  let octets = bytes.subarray(first);
  if (octets.length === 0) octets = Buffer.from([0]);
  if (octets[0]! > EXTRA_BYTE_LIMIT) octets = Buffer.concat([Buffer.from([0]), octets]);
  return new Uint8Array(octets).buffer;
}

const nameOf = (name: x509.Name): Name => AsnConvert.parse(name.toArrayBuffer(), Name);
const extensionOf = (extension: x509.Extension): Extension =>
  AsnConvert.parse(extension.rawData, Extension);

interface Draft {
  serialNumber: string;
  subject: x509.Name;
  issuer: x509.Name;
  notBefore: Date;
  notAfter: Date;
  spki: ArrayBuffer;
  extensions: x509.Extension[];
}

/**
 * Construit le TBS, le fait signer par `sign`, assemble le certificat, le relit et VÉRIFIE sa signature contre
 * `verifier` avant de le rendre : un DER mal formé ou une signature d'une autre clé ne sort jamais (R-03). L'erreur
 * ne reproduit ni la signature ni le message du signataire.
 */
async function assemble(
  draft: Draft,
  sign: (tbs: Uint8Array) => Promise<Uint8Array>,
  verifier: x509.X509Certificate | null,
): Promise<x509.X509Certificate> {
  const algorithm = new AlgorithmIdentifier({ algorithm: ECDSA_WITH_SHA256 });
  const tbsCertificate = new TBSCertificate({
    version: Version.v3,
    serialNumber: serialNumberOctets(draft.serialNumber),
    signature: algorithm,
    issuer: nameOf(draft.issuer),
    validity: new Validity({ notBefore: draft.notBefore, notAfter: draft.notAfter }),
    subject: nameOf(draft.subject),
    subjectPublicKeyInfo: AsnConvert.parse(draft.spki, SubjectPublicKeyInfo),
    extensions: new Extensions(draft.extensions.map(extensionOf)),
  });
  const signature = await sign(new Uint8Array(AsnConvert.serialize(tbsCertificate)));
  const der = AsnConvert.serialize(
    new Certificate({
      tbsCertificate,
      signatureAlgorithm: algorithm,
      signatureValue: new Uint8Array(signature).buffer,
    }),
  );
  let cert: x509.X509Certificate;
  let valid: boolean;
  try {
    cert = new x509.X509Certificate(der);
    valid = await cert.verify({ publicKey: verifier ?? cert, signatureOnly: true });
  } catch {
    valid = false;
    cert = undefined as never;
  }
  if (!valid) throw new Error('Certificat signé refusé à la vérification locale');
  return cert;
}

/**
 * Émission commune (R-09, R-03) : CSR signé par sa propre clé, clé P-256, sujet `CN=<device_id>, O=<operator_id>`
 * imposé, extensions fixées par le serveur (celles demandées par le CSR sont ignorées), série aléatoire de 128 bits,
 * `notBefore` = maintenant − 5 min. Tout contrôle du CSR précède la signature : un CSR refusé n'appelle jamais
 * `authority.sign` (FR-002).
 */
export async function issueDeviceCertificate(
  authority: CertificateAuthority,
  csr: Pkcs10,
  subject: DeviceSubject,
  notAfter: Date,
  now: Date = new Date(),
  random: RandomBytes = secureRandom,
): Promise<IssuedDeviceCertificate> {
  if (!IDENTIFIER.test(subject.deviceId) || !IDENTIFIER.test(subject.operatorId))
    throw new DeviceCsrError('identifiant de sujet invalide');
  assertP256(csr);
  let signed: boolean;
  try {
    signed = await csr.verify();
  } catch {
    signed = false;
  }
  if (!signed) throw new DeviceCsrError('CSR non signé par sa propre clé');
  const notBefore = new Date(now.getTime() - FIVE_MINUTES);
  if (!(notAfter.getTime() > now.getTime())) throw new DeviceCsrError('échéance déjà passée');
  const cert = await assemble(
    {
      serialNumber: randomSerial(random),
      subject: new x509.Name([{ CN: [subject.deviceId] }, { O: [subject.operatorId] }]),
      issuer: authority.cert.subjectName,
      notBefore,
      notAfter,
      spki: csr.publicKey.rawData,
      extensions: [
        new x509.BasicConstraintsExtension(false, undefined, true),
        new x509.KeyUsagesExtension(x509.KeyUsageFlags.digitalSignature, true),
        new x509.ExtendedKeyUsageExtension([x509.ExtendedKeyUsage.clientAuth], false),
        await x509.AuthorityKeyIdentifierExtension.create(authority.cert, false),
        await x509.SubjectKeyIdentifierExtension.create(csr.publicKey, false),
      ],
    },
    (tbs) => authority.sign(tbs),
    authority.cert,
  );
  const der = Buffer.from(cert.rawData);
  return {
    pem: cert.toString('pem'),
    sha256: createHash('sha256').update(der).digest(),
    notAfter: cert.notAfter,
  };
}

/**
 * Certificat d'autorité auto-signé (commande d'administration, WP07) : `cA=true`, `pathLen=0` (critique),
 * `keyCertSign | cRLSign` (critique), SKI. Signé par `sign` (clé dans KMS), relu et vérifié avec sa propre clé
 * avant d'être rendu.
 */
export async function createSelfSignedAuthority(
  sign: (tbs: Uint8Array) => Promise<Uint8Array>,
  publicKeySpki: Uint8Array,
  commonName: string,
  notAfter: Date,
  now: Date = new Date(),
  random: RandomBytes = secureRandom,
): Promise<x509.X509Certificate> {
  if (!(notAfter.getTime() > now.getTime())) throw new Error('Échéance d’autorité déjà passée');
  const spki = new Uint8Array(publicKeySpki).buffer;
  const name = new x509.Name([{ CN: [commonName] }]);
  return assemble(
    {
      serialNumber: randomSerial(random),
      subject: name,
      issuer: name,
      notBefore: new Date(now.getTime() - FIVE_MINUTES),
      notAfter,
      spki,
      extensions: [
        new x509.BasicConstraintsExtension(true, 0, true),
        new x509.KeyUsagesExtension(
          x509.KeyUsageFlags.keyCertSign | x509.KeyUsageFlags.cRLSign,
          true,
        ),
        await x509.SubjectKeyIdentifierExtension.create(new x509.PublicKey(spki), false),
      ],
    },
    sign,
    null,
  );
}
