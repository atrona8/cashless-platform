// Code d'activation du caissier (mission 14m WP09 ; ORG-12, ADR-339, research R6) : 8 chiffres tirés par
// `crypto.randomInt` (uniforme, sans biais), empreinte HMAC-SHA256 à clé dédiée `CASHIER_CODE_HMAC_KEY` hors base
// (jamais un SHA simple : 10^8 valeurs se forceraient hors ligne si la base fuyait). Ni le code ni l'empreinte ne
// sont journalisés ni rendus par une lecture.
//
// Empreinte liée à la personne : HMAC-SHA256(clé, `<user_id>:<code>`). Deux caissiers au même code ont des empreintes
// différentes. MISSION E (activation) : chercher le code ouvert PAR `user_id` (jamais par empreinte seule), recalculer
// la même empreinte, comparer à temps constant (`timingSafeEqual`), avec une limite d'essais tenue en base
// (`attempts`) ; aucune limite n'est codée par WP09 (émission seule).
//
// A RELIRE PAR UNE PERSONNE (cryptographie, clé).
import { createHmac, randomInt } from 'node:crypto';

export const CASHIER_CODE_DIGITS = 8;
export const CASHIER_CODE_KEY = Symbol('CASHIER_CODE_KEY');
const MIN_KEY_LENGTH = 32;

/** Clé de test, hors production seulement : sa valeur est publique. */
export const TEST_CASHIER_CODE_HMAC_KEY = Buffer.from(
  'cashless-cashier-code-hmac-key-de-test-uniquement-0',
  'utf8',
);
/** Autres secrets HMAC du serveur : la clé du code du caissier doit en être distincte en production. */
const OTHER_KEYS = [
  'CLAIM_CODE_HMAC_KEY',
  'IDEMPOTENCY_HMAC_KEY',
  'ENROLLMENT_CODE_HMAC_KEY',
  'CUSTOMER_AUTH_HMAC_KEY',
  'VENDOR_PIN_IDEMPOTENCY_SECRET',
  'VENDOR_PIN_CALL_KEY',
  'VENDOR_CODE_HMAC_KEY',
] as const;

export function generateCashierCode(): string {
  return String(randomInt(0, 10 ** CASHIER_CODE_DIGITS)).padStart(CASHIER_CODE_DIGITS, '0');
}

/** Empreinte hexadécimale (64 caractères) du code de 8 chiffres de cette personne ; toute autre forme lève avant le calcul. */
export function cashierCodeHash(userId: string, code: string, key: Buffer): string {
  if (key.length < MIN_KEY_LENGTH)
    throw new Error(`Empreinte du code du caissier : clé de ${MIN_KEY_LENGTH} octets au moins`);
  if (!/^[0-9]{8}$/.test(code)) throw new Error('Code du caissier : 8 chiffres attendus');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId))
    throw new Error('Code du caissier : identifiant de personne attendu');
  return createHmac('sha256', key).update(`${userId.toLowerCase()}:${code}`, 'ascii').digest('hex');
}

/**
 * `CASHIER_CODE_HMAC_KEY` : 32 octets au moins (hexadécimal ou base64). Absente en production : refus de démarrer ;
 * la clé de test et une clé égale à un autre secret HMAC du serveur sont refusées en production.
 */
export function cashierCodeKey(env: NodeJS.ProcessEnv, production: boolean): Buffer {
  const raw = env.CASHIER_CODE_HMAC_KEY;
  if (!raw) {
    if (production)
      throw new Error(
        'CASHIER_CODE_HMAC_KEY manquant : secret de l’empreinte des codes des caissiers obligatoire en production',
      );
    return TEST_CASHIER_CODE_HMAC_KEY;
  }
  const key =
    /^[0-9a-fA-F]+$/.test(raw) && raw.length % 2 === 0
      ? Buffer.from(raw, 'hex')
      : Buffer.from(raw, 'base64');
  if (key.length < MIN_KEY_LENGTH)
    throw new Error('CASHIER_CODE_HMAC_KEY : 32 octets au moins attendus');
  if (production) {
    if (TEST_CASHIER_CODE_HMAC_KEY.equals(key))
      throw new Error('CASHIER_CODE_HMAC_KEY : secret de test refusé en production');
    for (const name of OTHER_KEYS)
      if (env[name] === raw) throw new Error(`CASHIER_CODE_HMAC_KEY : doit différer de ${name}`);
  }
  return key;
}
