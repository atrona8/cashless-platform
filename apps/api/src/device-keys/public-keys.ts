// Matériel public des clés des terminaux (mission 12b-2, `interfaces.md` §3) : faisceau PEM des autorités et JWKS des
// clés de jetons. Lecture et contrôle seulement : aucun appel à KMS, aucune signature. Tout refus est une
// `DeviceKeysConfigError` dont le message nomme le réglage fautif et ne reproduit jamais ni un chemin, ni une valeur
// lue, ni un extrait du fichier.
//
// Limite à ne pas prendre pour une garantie : le refus de clé privée ne couvre que les formes connues (en-tête PEM
// `PRIVATE KEY`, champs privés RFC 7518 d'un JWK). Le vrai garde-fou est que le mode `real` ne lit jamais de clé
// privée : elles restent dans KMS.
import 'reflect-metadata'; // requis par @peculiar/x509 (tsyringe)
import { createHash, createPublicKey, verify as cryptoVerify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { AsnConvert } from '@peculiar/asn1-schema';
import { Certificate } from '@peculiar/asn1-x509';
import * as x509 from '@peculiar/x509';
import type { JWK } from 'jose';

/** Nombre maximal d'entrées d'un faisceau ou d'un JWKS (une active, trois retirées au plus). */
export const MAX_DEVICE_KEY_ENTRIES = 4;

const CA_SETTING = 'DEVICE_CA_CERT_FILE';
const CA_ACTIVE_SETTING = 'DEVICE_CA_ACTIVE_CERT_SHA256';
const JWKS_SETTING = 'DEVICE_TOKEN_PUBLIC_KEYS_FILE';
const KID_SETTING = 'DEVICE_TOKEN_ACTIVE_KID';

/** Configuration des clés des terminaux invalide. Le message nomme le réglage, jamais une valeur lue. */
export class DeviceKeysConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DeviceKeysConfigError';
  }
}

export interface DeviceAuthority {
  cert: x509.X509Certificate;
  /** Ré-encodage normalisé du certificat (jamais le texte brut du fichier). */
  pem: string;
  /** SHA-256 du DER, en hexadécimal minuscule. */
  sha256: string;
  active: boolean;
}

export interface DeviceTokenPublicKey {
  kid: string;
  jwk: JWK;
  active: boolean;
}

function readText(file: string, setting: string): string {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    throw new DeviceKeysConfigError(`${setting} : fichier illisible`);
  }
}

// --- Faisceau des autorités ---------------------------------------------------------------------------------------

const ECDSA_HASH: Record<string, string> = {
  '1.2.840.10045.4.3.2': 'sha256',
  '1.2.840.10045.4.3.3': 'sha384',
  '1.2.840.10045.4.3.4': 'sha512',
};

/** Clé EC P-256 en SPKI DER ? */
function isP256(spki: Buffer): boolean {
  try {
    const key = createPublicKey({ key: spki, format: 'der', type: 'spki' });
    return key.asymmetricKeyType === 'ec' && key.asymmetricKeyDetails?.namedCurve === 'prime256v1';
  } catch {
    return false;
  }
}

/** Le certificat est-il signé par sa propre clé publique (ECDSA) ? Vérification synchrone, sans WebCrypto. */
function signedByOwnKey(cert: x509.X509Certificate): boolean {
  try {
    const parsed = AsnConvert.parse(cert.rawData, Certificate);
    const hash = ECDSA_HASH[parsed.signatureAlgorithm.algorithm];
    if (hash === undefined) return false;
    const key = createPublicKey({
      key: Buffer.from(cert.publicKey.rawData),
      format: 'der',
      type: 'spki',
    });
    return cryptoVerify(
      hash,
      Buffer.from(AsnConvert.serialize(parsed.tbsCertificate)),
      key,
      Buffer.from(parsed.signatureValue),
    );
  } catch {
    return false;
  }
}

function assertAuthorityShape(cert: x509.X509Certificate, index: number): void {
  const label = `${CA_SETTING} : autorité n° ${index + 1}`;
  if (!isP256(Buffer.from(cert.publicKey.rawData)))
    throw new DeviceKeysConfigError(`${label} : clé ECDSA P-256 attendue`);
  if (cert.subject !== cert.issuer || !signedByOwnKey(cert))
    throw new DeviceKeysConfigError(`${label} : certificat auto-signé attendu`);
  const basic = cert.getExtension(x509.BasicConstraintsExtension);
  if (basic === null || !basic.ca)
    throw new DeviceKeysConfigError(`${label} : BasicConstraints cA=true attendu`);
  const usage = cert.getExtension(x509.KeyUsagesExtension);
  if (usage === null || (usage.usages & x509.KeyUsageFlags.keyCertSign) === 0)
    throw new DeviceKeysConfigError(`${label} : KeyUsage keyCertSign attendu`);
}

/**
 * Lit le faisceau PEM `DEVICE_CA_CERT_FILE` : 1 à 4 autorités auto-signées P-256 (`cA=true`, `keyCertSign`).
 * - Mode `real` (`activeSha256` non nul) : exactement une entrée porte l'empreinte active, sans doublon.
 * - Mode `fake` (`activeSha256 === null`) : un seul certificat, actif d'office.
 * L'échéance des certificats n'est pas contrôlée ici : `certificateNotAfter` (WP03) s'en charge.
 */
export function readAuthorityBundle(file: string, activeSha256: string | null): DeviceAuthority[] {
  const text = readText(file, CA_SETTING);
  // Avant tout autre contrôle : aucune clé privée (`PRIVATE KEY`, `EC PRIVATE KEY`, `ENCRYPTED PRIVATE KEY`…).
  if (/PRIVATE KEY/.test(text))
    throw new DeviceKeysConfigError(`${CA_SETTING} : clé privée interdite dans le faisceau`);
  const headers = text.match(/-----BEGIN [^-]*-----/g) ?? [];
  if (headers.some((header) => header !== '-----BEGIN CERTIFICATE-----'))
    throw new DeviceKeysConfigError(`${CA_SETTING} : seuls des blocs CERTIFICATE sont permis`);
  const blocks = x509.PemConverter.decode(text);
  if (blocks.length === 0 || blocks.length !== headers.length)
    throw new DeviceKeysConfigError(`${CA_SETTING} : faisceau vide ou illisible`);
  if (blocks.length > MAX_DEVICE_KEY_ENTRIES)
    throw new DeviceKeysConfigError(
      `${CA_SETTING} : ${MAX_DEVICE_KEY_ENTRIES} autorités au plus (une active, les autres retirées)`,
    );
  const real = activeSha256 !== null;
  if (!real && blocks.length !== 1)
    throw new DeviceKeysConfigError(`${CA_SETTING} : un seul certificat attendu en mode fake`);
  const wanted = real ? activeSha256.toLowerCase() : null;
  if (wanted !== null && !/^[0-9a-f]{64}$/.test(wanted))
    throw new DeviceKeysConfigError(`${CA_ACTIVE_SETTING} : 64 caractères hexadécimaux attendus`);
  const authorities = blocks.map((der, index): DeviceAuthority => {
    let cert: x509.X509Certificate;
    try {
      cert = new x509.X509Certificate(der);
    } catch {
      throw new DeviceKeysConfigError(`${CA_SETTING} : autorité n° ${index + 1} illisible`);
    }
    assertAuthorityShape(cert, index);
    const sha256 = createHash('sha256').update(Buffer.from(cert.rawData)).digest('hex');
    return {
      cert,
      pem: x509.PemConverter.encode(cert.rawData, 'CERTIFICATE'),
      sha256,
      active: wanted === null || sha256 === wanted,
    };
  });
  if (new Set(authorities.map((a) => a.sha256)).size !== authorities.length)
    throw new DeviceKeysConfigError(`${CA_SETTING} : la même autorité figure deux fois`);
  const actives = authorities.filter((a) => a.active).length;
  if (actives === 0)
    throw new DeviceKeysConfigError(`${CA_ACTIVE_SETTING} : aucune autorité du faisceau ne l'a`);
  if (actives > 1)
    throw new DeviceKeysConfigError(`${CA_ACTIVE_SETTING} : plusieurs autorités actives`);
  return authorities;
}

// --- JWKS des clés de jetons --------------------------------------------------------------------------------------

/** Champs privés d'un JWK (RFC 7518 §6.2.2, §6.3.2, §6.4) : liste fermée, tout autre champ est ignoré. */
const PRIVATE_JWK_FIELDS = ['d', 'p', 'q', 'dp', 'dq', 'qi', 'k', 'oth'] as const;
const B64URL_32 = /^[A-Za-z0-9_-]{43}$/;

/** Empreinte RFC 7638 d'une clé EC (membres requis en ordre lexicographique, SHA-256, base64url). */
function ecThumbprint(crv: string, x: string, y: string): string {
  const canonical = JSON.stringify({ crv, kty: 'EC', x, y });
  return createHash('sha256').update(canonical).digest('base64url');
}

function isCanonicalCoordinate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    B64URL_32.test(value) &&
    Buffer.from(value, 'base64url').toString('base64url') === value
  );
}

/**
 * Lit le JWKS `DEVICE_TOKEN_PUBLIC_KEYS_FILE` (`{ keys: [...] }`) : 1 à 4 clés publiques EC P-256, `alg` ES256 explicite,
 * `kid` égal à l'empreinte RFC 7638, une seule clé active (`activeKid`, qui doit figurer). Le `jwk` rendu est
 * reconstruit : aucun champ inconnu du fichier n'en ressort.
 */
export function readTokenJwks(file: string, activeKid: string): DeviceTokenPublicKey[] {
  let document: unknown;
  try {
    document = JSON.parse(readText(file, JWKS_SETTING));
  } catch (error) {
    if (error instanceof DeviceKeysConfigError) throw error;
    throw new DeviceKeysConfigError(`${JWKS_SETTING} : JSON invalide`);
  }
  const keys = (document as { keys?: unknown } | null)?.keys;
  if (!Array.isArray(keys) || keys.length === 0)
    throw new DeviceKeysConfigError(`${JWKS_SETTING} : tableau « keys » non vide attendu`);
  if (keys.length > MAX_DEVICE_KEY_ENTRIES)
    throw new DeviceKeysConfigError(
      `${JWKS_SETTING} : ${MAX_DEVICE_KEY_ENTRIES} clés au plus (une active, les autres retirées)`,
    );
  // Refus des champs privés avant tout autre contrôle, sur toutes les entrées.
  keys.forEach((entry: unknown, index) => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry))
      throw new DeviceKeysConfigError(`${JWKS_SETTING} : clé n° ${index + 1} illisible`);
    if (PRIVATE_JWK_FIELDS.some((field) => field in entry))
      throw new DeviceKeysConfigError(
        `${JWKS_SETTING} : clé n° ${index + 1} : champ privé interdit`,
      );
  });
  const seen = new Set<string>();
  const result = keys.map((raw: Record<string, unknown>, index): DeviceTokenPublicKey => {
    const label = `${JWKS_SETTING} : clé n° ${index + 1}`;
    if (raw.kty !== 'EC') throw new DeviceKeysConfigError(`${label} : kty EC attendu`);
    if (raw.crv !== 'P-256') throw new DeviceKeysConfigError(`${label} : crv P-256 attendu`);
    if (raw.alg !== 'ES256') throw new DeviceKeysConfigError(`${label} : alg ES256 attendu`);
    if (raw.use !== undefined && raw.use !== 'sig')
      throw new DeviceKeysConfigError(`${label} : use « sig » attendu`);
    const { x, y, kid } = raw;
    if (!isCanonicalCoordinate(x) || !isCanonicalCoordinate(y))
      throw new DeviceKeysConfigError(`${label} : coordonnées x et y illisibles`);
    try {
      createPublicKey({ key: { kty: 'EC', crv: 'P-256', x, y }, format: 'jwk' });
    } catch {
      throw new DeviceKeysConfigError(`${label} : point hors de la courbe P-256`);
    }
    if (typeof kid !== 'string' || kid !== ecThumbprint('P-256', x, y))
      throw new DeviceKeysConfigError(`${label} : kid différent de l'empreinte RFC 7638 de la clé`);
    if (seen.has(kid)) throw new DeviceKeysConfigError(`${label} : kid en double`);
    seen.add(kid);
    return {
      kid,
      jwk: { kty: 'EC', crv: 'P-256', x, y, kid, alg: 'ES256', use: 'sig' },
      active: kid === activeKid,
    };
  });
  const actives = result.filter((key) => key.active).length;
  if (actives === 0)
    throw new DeviceKeysConfigError(`${KID_SETTING} : aucune clé du JWKS ne porte ce kid`);
  if (actives > 1) throw new DeviceKeysConfigError(`${KID_SETTING} : plusieurs clés actives`);
  return result;
}
