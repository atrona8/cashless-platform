// Gabarits des clés des terminaux (mission 12b-2, WP01) : faisceau d'autorités et JWKS générés dans un dossier
// temporaire privé (modèle : `tls.ts`). Réutilisés par WP02, WP03, WP04 et WP06 : noms stables.
// Les clés privées restent EN MÉMOIRE (`KeyObject` non exporté, ou clé de `FakeKms`) : aucune n'est écrite dans un
// faisceau ni sur disque. Les variantes défectueuses servent aux tests de refus ; la seule chose « privée » qu'elles
// écrivent est un bloc d'octets aléatoires sous un en-tête `PRIVATE KEY`, jamais une vraie clé.
//
// Exports (une ligne chacun) :
// - `makeAuthorityBundle(n, options)` : N autorités P-256 auto-signées, fichier PEM, signataires en mémoire ;
// - `makeTokenJwks(n, options)` : N clés de jetons, fichier JWKS, `kid` = empreinte RFC 7638, signataires en mémoire ;
// - `authorityVariant(kind)` : un certificat défectueux nommé (`rsa`, `not-ca`, `foreign-signed`…) ;
// - `writeBundle(dir, pems)` / `bundleWithPrivateKey(…)` : écrit un faisceau arbitraire, ou piégé d'un en-tête privé ;
// - `writeJwks(dir, document)` / `jwkVariant(base, kind)` : écrit un JWKS arbitraire, ou une variante défectueuse.
import 'reflect-metadata';
import {
  createHash,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
  sign as cryptoSign,
  webcrypto,
  type KeyObject,
} from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AsnConvert } from '@peculiar/asn1-schema';
import { Certificate } from '@peculiar/asn1-x509';
import * as x509 from '@peculiar/x509';
import type { JWK } from 'jose';
import type { FakeKms } from '../../src/kms/fake-kms';

x509.cryptoProvider.set(webcrypto as never);

const EC_P256 = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const ECDSA_SHA256 = { name: 'ECDSA', hash: 'SHA-256' } as const;
const DAY = 86_400_000;

/** Signe des octets avec une clé tenue en mémoire ou dans `FakeKms` : signature DER (X9.62). */
export interface FixtureSigner {
  sign(message: Uint8Array): Promise<Buffer>;
  /** Référence `FakeKms` quand la clé y vit, sinon `undefined` (clé en mémoire). */
  kmsRef?: string;
  /** Clé publique SPKI DER. */
  spki: Buffer;
}

export interface FixtureDir {
  dir: string;
  /** Supprime le dossier (aussi supprimé à la sortie du processus). */
  dispose(): void;
}

const pendingDirs = new Set<string>();
process.once('exit', () => pendingDirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

function tempDir(prefix: string): FixtureDir {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  pendingDirs.add(dir);
  const dispose = () => {
    pendingDirs.delete(dir);
    rmSync(dir, { recursive: true, force: true });
  };
  return { dir, dispose };
}

/** Clé P-256 : dans `FakeKms` si fourni, sinon en mémoire. */
async function newSigner(kms?: FakeKms): Promise<FixtureSigner> {
  if (kms !== undefined) {
    const kmsRef = await kms.createKey('ECC_NIST_P256');
    return {
      kmsRef,
      spki: await kms.publicKey(kmsRef),
      sign: (message) => kms.sign(kmsRef, message),
    };
  }
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  return memorySigner(privateKey, publicKey);
}

function memorySigner(privateKey: KeyObject, publicKey: KeyObject): FixtureSigner {
  return {
    spki: publicKey.export({ type: 'spki', format: 'der' }),
    sign: async (message) => cryptoSign('sha256', message, { key: privateKey, dsaEncoding: 'der' }),
  };
}

const sha256Hex = (der: ArrayBuffer | Uint8Array): string =>
  createHash('sha256')
    .update(Buffer.from(der as ArrayBuffer))
    .digest('hex');

function serial(): string {
  const bytes = randomBytes(16);
  bytes[0] = bytes[0]! & 0x7f;
  return bytes.toString('hex');
}

interface AuthorityOptions {
  name?: string;
  basicCa?: boolean | null; // `null` : pas d'extension BasicConstraints
  usages?: number | null; // `null` : pas d'extension KeyUsage
  notBefore?: Date;
  notAfter?: Date;
}

/**
 * Certificat de la clé `publicSpki`, SIGNÉ par `signer` (qui peut être la clé elle-même, ou une autre) : le TBS est
 * construit par `@peculiar/x509` puis re-signé par le signataire (donc aussi une clé de `FakeKms`).
 */
async function buildCertificate(
  publicSpki: Buffer,
  signer: FixtureSigner,
  subject: string,
  issuer: string,
  options: AuthorityOptions = {},
): Promise<x509.X509Certificate> {
  const publicKey = await webcrypto.subtle.importKey('spki', publicSpki, EC_P256, true, ['verify']);
  const throwaway = await webcrypto.subtle.generateKey(EC_P256, false, ['sign', 'verify']);
  const extensions: x509.Extension[] = [];
  const basicCa = options.basicCa === undefined ? true : options.basicCa;
  if (basicCa !== null) extensions.push(new x509.BasicConstraintsExtension(basicCa, 0, true));
  const usages =
    options.usages === undefined
      ? x509.KeyUsageFlags.keyCertSign | x509.KeyUsageFlags.cRLSign
      : options.usages;
  if (usages !== null) extensions.push(new x509.KeyUsagesExtension(usages, true));
  extensions.push(await x509.SubjectKeyIdentifierExtension.create(publicKey));
  const draft = await x509.X509CertificateGenerator.create({
    serialNumber: serial(),
    subject,
    issuer,
    notBefore: options.notBefore ?? new Date(Date.now() - DAY),
    notAfter: options.notAfter ?? new Date(Date.now() + 800 * DAY),
    signingAlgorithm: ECDSA_SHA256,
    publicKey,
    signingKey: throwaway.privateKey,
    extensions,
  });
  const parsed = AsnConvert.parse(draft.rawData, Certificate);
  const signature = await signer.sign(new Uint8Array(AsnConvert.serialize(parsed.tbsCertificate)));
  parsed.signatureValue = new Uint8Array(signature).buffer;
  return new x509.X509Certificate(AsnConvert.serialize(parsed));
}

const pemOf = (cert: x509.X509Certificate): string =>
  x509.PemConverter.encode(cert.rawData, 'CERTIFICATE');

/** Écrit un faisceau PEM arbitraire (liste de blocs) dans un dossier temporaire du gabarit. */
export function writeBundle(dir: string, pems: string[]): string {
  const file = join(dir, `bundle-${randomBytes(4).toString('hex')}.pem`);
  writeFileSync(file, pems.join('\n'), { mode: 0o600 });
  return file;
}

export interface FixtureAuthority {
  cert: x509.X509Certificate;
  pem: string;
  sha256: string;
  /** Signe un TBS : la clé reste en mémoire (ou dans `FakeKms`). */
  signer: FixtureSigner;
}

export interface AuthorityBundle extends FixtureDir {
  file: string;
  authorities: FixtureAuthority[];
  /** Empreinte de l'autorité active (minuscules) : valeur de `DEVICE_CA_ACTIVE_CERT_SHA256`. */
  activeSha256: string;
  signers: FixtureSigner[];
}

/**
 * N autorités P-256 auto-signées (`cA=true`, `keyCertSign`) dans un faisceau PEM. `activeIndex` (0 par défaut)
 * désigne l'active. `kms` : les clés vivent alors dans `FakeKms` (références dans `signer.kmsRef`).
 */
export async function makeAuthorityBundle(
  n: number,
  options: { kms?: FakeKms; activeIndex?: number } = {},
): Promise<AuthorityBundle> {
  const fixture = tempDir('cashless-device-authorities-');
  const authorities: FixtureAuthority[] = [];
  for (let i = 0; i < n; i += 1) {
    const signer = await newSigner(options.kms);
    const name = `CN=Autorite de test ${i + 1}`;
    const cert = await buildCertificate(signer.spki, signer, name, name);
    authorities.push({ cert, pem: pemOf(cert), sha256: sha256Hex(cert.rawData), signer });
  }
  const file = writeBundle(
    fixture.dir,
    authorities.map((a) => a.pem),
  );
  return {
    ...fixture,
    file,
    authorities,
    activeSha256: authorities[options.activeIndex ?? 0]!.sha256,
    signers: authorities.map((a) => a.signer),
  };
}

export type AuthorityVariantKind =
  | 'rsa'
  | 'p384'
  | 'not-ca'
  | 'no-basic-constraints'
  | 'no-key-cert-sign'
  | 'no-key-usage'
  | 'foreign-signed' // émetteur différent, signé par une autre clé
  | 'renamed-self' // signé par sa propre clé, mais sujet ≠ émetteur
  | 'forged-self' // même nom pour sujet et émetteur, mais signé par une autre clé
  | 'expired'; // valide sur tout le reste : l'échéance n'est pas contrôlée ici

/** Un certificat défectueux nommé, avec son PEM et son empreinte. */
export async function authorityVariant(
  kind: AuthorityVariantKind,
): Promise<{ pem: string; sha256: string }> {
  const name = `CN=Variante ${kind}`;
  if (kind === 'rsa' || kind === 'p384') {
    const algorithm =
      kind === 'rsa'
        ? {
            name: 'RSASSA-PKCS1-v1_5',
            modulusLength: 2048,
            publicExponent: new Uint8Array([1, 0, 1]),
            hash: 'SHA-256',
          }
        : { name: 'ECDSA', namedCurve: 'P-384', hash: 'SHA-384' };
    const keys = (await webcrypto.subtle.generateKey(algorithm as never, false, [
      'sign',
      'verify',
    ])) as webcrypto.CryptoKeyPair;
    const cert = await x509.X509CertificateGenerator.createSelfSigned({
      serialNumber: serial(),
      name,
      notBefore: new Date(Date.now() - DAY),
      notAfter: new Date(Date.now() + 800 * DAY),
      signingAlgorithm: algorithm as never,
      keys,
      extensions: [
        new x509.BasicConstraintsExtension(true, 0, true),
        new x509.KeyUsagesExtension(x509.KeyUsageFlags.keyCertSign, true),
      ],
    });
    return { pem: pemOf(cert), sha256: sha256Hex(cert.rawData) };
  }
  const signer = await newSigner();
  const other = await newSigner();
  const options: Record<string, AuthorityOptions> = {
    'not-ca': { basicCa: false },
    'no-basic-constraints': { basicCa: null },
    'no-key-cert-sign': { usages: x509.KeyUsageFlags.digitalSignature },
    'no-key-usage': { usages: null },
    expired: {
      notBefore: new Date(Date.now() - 900 * DAY),
      notAfter: new Date(Date.now() - 100 * DAY),
    },
  };
  const cert =
    kind === 'foreign-signed'
      ? await buildCertificate(signer.spki, other, name, 'CN=Autre autorite')
      : kind === 'renamed-self'
        ? await buildCertificate(signer.spki, signer, name, 'CN=Autre nom')
        : kind === 'forged-self'
          ? await buildCertificate(signer.spki, other, name, name)
          : await buildCertificate(signer.spki, signer, name, name, options[kind]);
  return { pem: pemOf(cert), sha256: sha256Hex(cert.rawData) };
}

/**
 * Faisceau valide piégé d'un bloc sous l'en-tête `header` (octets aléatoires, pas une vraie clé), placé après le
 * certificat. Rend le chemin du fichier.
 */
export function bundleWithPrivateKey(
  bundle: AuthorityBundle,
  header: 'PRIVATE KEY' | 'EC PRIVATE KEY' | 'ENCRYPTED PRIVATE KEY' = 'PRIVATE KEY',
): string {
  const body = x509.PemConverter.encode(randomBytes(48), header);
  return writeBundle(bundle.dir, [...bundle.authorities.map((a) => a.pem), body]);
}

// --- JWKS ----------------------------------------------------------------------------------------------------------

export interface TokenJwks extends FixtureDir {
  file: string;
  kids: string[];
  activeKid: string;
  jwks: { keys: JWK[] };
  signers: FixtureSigner[];
}

/** Empreinte RFC 7638 d'une clé EC P-256 en SPKI DER. */
export function thumbprintOf(spki: Buffer): string {
  const { x, y } = createPublicKey({ key: spki, format: 'der', type: 'spki' }).export({
    format: 'jwk',
  });
  return createHash('sha256')
    .update(JSON.stringify({ crv: 'P-256', kty: 'EC', x, y }))
    .digest('base64url');
}

/** JWK public de jeton (`alg` ES256, `use` sig, `kid` = empreinte) d'une clé SPKI DER. */
export function publicJwkOf(spki: Buffer): JWK {
  const { x, y } = createPublicKey({ key: spki, format: 'der', type: 'spki' }).export({
    format: 'jwk',
  });
  return { kty: 'EC', crv: 'P-256', x, y, kid: thumbprintOf(spki), alg: 'ES256', use: 'sig' };
}

/** Écrit un JWKS arbitraire (objet, ou texte tel quel) dans un dossier temporaire du gabarit. */
export function writeJwks(dir: string, document: unknown): string {
  const file = join(dir, `jwks-${randomBytes(4).toString('hex')}.json`);
  writeFileSync(file, typeof document === 'string' ? document : JSON.stringify(document), {
    mode: 0o600,
  });
  return file;
}

/** N clés de jetons P-256 ; `activeIndex` (0 par défaut) désigne l'active ; `kms` : clés dans `FakeKms`. */
export async function makeTokenJwks(
  n: number,
  options: { kms?: FakeKms; activeIndex?: number } = {},
): Promise<TokenJwks> {
  const fixture = tempDir('cashless-device-jwks-');
  const signers: FixtureSigner[] = [];
  for (let i = 0; i < n; i += 1) signers.push(await newSigner(options.kms));
  const keys = signers.map((signer) => publicJwkOf(signer.spki));
  const jwks = { keys };
  const kids = keys.map((key) => key.kid!);
  return {
    ...fixture,
    file: writeJwks(fixture.dir, jwks),
    kids,
    activeKid: kids[options.activeIndex ?? 0]!,
    jwks,
    signers,
  };
}

export type JwkVariantKind =
  | 'private-d'
  | 'private-crt' // p, q, dp, dq, qi
  | 'private-k'
  | 'wrong-kid' // kid valide pour une autre clé
  | 'alg-none'
  | 'alg-missing'
  | 'alg-es384'
  | 'crv-p384'
  | 'kty-rsa'
  | 'use-enc'
  | 'off-curve'
  | 'extra-field';

/** Variante défectueuse d'un JWK public valide (`base`), `other` fournissant le `kid` d'une autre clé. */
export function jwkVariant(base: JWK, kind: JwkVariantKind, other?: JWK): JWK {
  const copy: Record<string, unknown> = { ...base };
  switch (kind) {
    case 'private-d':
      return { ...copy, d: randomBytes(32).toString('base64url') } as JWK;
    case 'private-crt':
      return { ...copy, p: 'AQ', q: 'AQ', dp: 'AQ', dq: 'AQ', qi: 'AQ' } as JWK;
    case 'private-k':
      return { ...copy, k: randomBytes(32).toString('base64url') } as JWK;
    case 'wrong-kid':
      return { ...copy, kid: other!.kid } as JWK;
    case 'alg-none':
      return { ...copy, alg: 'none' } as JWK;
    case 'alg-missing': {
      delete copy.alg;
      return copy as JWK;
    }
    case 'alg-es384':
      return { ...copy, alg: 'ES384' } as JWK;
    case 'crv-p384':
      return { ...copy, crv: 'P-384' } as JWK;
    case 'kty-rsa':
      return { ...copy, kty: 'RSA' } as JWK;
    case 'use-enc':
      return { ...copy, use: 'enc' } as JWK;
    case 'off-curve': {
      // Même `x`, `y` altéré : hors courbe ; le `kid` est recalculé pour que seul ce défaut soit en cause.
      const y = Buffer.from(base.y!, 'base64url');
      y[31] = y[31]! ^ 0x01;
      const altered = { ...copy, y: y.toString('base64url') };
      const kid = createHash('sha256')
        .update(JSON.stringify({ crv: 'P-256', kty: 'EC', x: base.x, y: altered.y }))
        .digest('base64url');
      return { ...altered, kid } as JWK;
    }
    case 'extra-field':
      return { ...copy, comment: 'ne doit pas ressortir', key_ops: ['sign'] } as JWK;
  }
}
