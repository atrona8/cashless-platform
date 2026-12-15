// Code d'activation du vendeur (mission E, WP09 ; FR-011, FR-012, NFR-002 ; interfaces.md §1.1, E3) : 8 chiffres
// tirés par `crypto.randomInt` (uniforme), empreinte HMAC-SHA256 à clé dédiée `VENDOR_CODE_HMAC_KEY` hors base,
// liée au vendeur : HMAC(clé, `<vendor_id>:<code>`). Le code est cherché PAR vendeur (jamais par empreinte seule) et
// comparé à temps constant (`timingSafeEqual`) ; les essais sont comptés en base AVANT la comparaison
// (`vendor_code_attempt`). Ni le code ni l'empreinte ne sont journalisés, audités ni rendus par une lecture.
// Dupliqué de `identity/cashier-access/cashier-code.ts` (fichier d'un autre lot, non modifié) : la clé est
// distincte et la liaison porte sur le vendeur.
// A RELIRE PAR UNE PERSONNE (cryptographie, clé, comparaison).
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

export const VENDOR_CODE_DIGITS = 8;
export const VENDOR_CODE_KEY = Symbol('VENDOR_CODE_KEY');
const MIN_KEY_LENGTH = 32;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Clé de test, hors production seulement : sa valeur est publique. */
export const TEST_VENDOR_CODE_HMAC_KEY = Buffer.from(
  'cashless-vendor-code-hmac-key-de-test-uniquement-00',
  'utf8',
);
/** Autres secrets HMAC du serveur : la clé du code du vendeur doit en être distincte en production. */
const OTHER_KEYS = [
  'CLAIM_CODE_HMAC_KEY',
  'IDEMPOTENCY_HMAC_KEY',
  'ENROLLMENT_CODE_HMAC_KEY',
  'CUSTOMER_AUTH_HMAC_KEY',
  'VENDOR_PIN_IDEMPOTENCY_SECRET',
  'VENDOR_PIN_CALL_KEY',
  'CASHIER_CODE_HMAC_KEY',
] as const;

/** Code de 8 chiffres, tirage uniforme. */
export function generateVendorCode(): string {
  return String(randomInt(0, 10 ** VENDOR_CODE_DIGITS)).padStart(VENDOR_CODE_DIGITS, '0');
}

/** Empreinte hexadécimale (64 caractères) du code de ce vendeur ; toute autre forme lève avant le calcul. */
export function vendorCodeHash(vendorId: string, code: string, key: Buffer): string {
  if (key.length < MIN_KEY_LENGTH)
    throw new Error(`Empreinte du code du vendeur : clé de ${MIN_KEY_LENGTH} octets au moins`);
  if (!/^[0-9]{8}$/.test(code)) throw new Error('Code du vendeur : 8 chiffres attendus');
  if (!UUID.test(vendorId)) throw new Error('Code du vendeur : identifiant de vendeur attendu');
  return createHmac('sha256', key)
    .update(`${vendorId.toLowerCase()}:${code}`, 'ascii')
    .digest('hex');
}

/** Égalité à temps constant de deux empreintes hexadécimales (longueurs différentes : faux, sans exception). */
export function sameCodeHash(expectedHex: string, computedHex: string): boolean {
  const expected = Buffer.from(expectedHex, 'hex');
  const computed = Buffer.from(computedHex, 'hex');
  return expected.length === computed.length && timingSafeEqual(expected, computed);
}

/**
 * `VENDOR_CODE_HMAC_KEY` : 32 octets au moins (hexadécimal ou base64). Absente en production : refus de démarrer ;
 * la clé de test et une clé égale à un autre secret HMAC du serveur (`CASHIER_CODE_HMAC_KEY` compris) sont refusées
 * en production.
 */
export function vendorCodeKey(env: NodeJS.ProcessEnv, production: boolean): Buffer {
  const raw = env.VENDOR_CODE_HMAC_KEY;
  if (!raw) {
    if (production)
      throw new Error(
        'VENDOR_CODE_HMAC_KEY manquant : secret de l’empreinte des codes des vendeurs obligatoire en production',
      );
    return TEST_VENDOR_CODE_HMAC_KEY;
  }
  const key =
    /^[0-9a-fA-F]+$/.test(raw) && raw.length % 2 === 0
      ? Buffer.from(raw, 'hex')
      : Buffer.from(raw, 'base64');
  if (key.length < MIN_KEY_LENGTH)
    throw new Error('VENDOR_CODE_HMAC_KEY : 32 octets au moins attendus');
  if (production) {
    if (TEST_VENDOR_CODE_HMAC_KEY.equals(key))
      throw new Error('VENDOR_CODE_HMAC_KEY : secret de test refusé en production');
    for (const name of OTHER_KEYS)
      if (env[name] === raw) throw new Error(`VENDOR_CODE_HMAC_KEY : doit différer de ${name}`);
  }
  return key;
}
