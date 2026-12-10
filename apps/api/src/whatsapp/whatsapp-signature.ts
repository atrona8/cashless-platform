// Signature des notifications de Meta (mission W) : en-tête `X-Hub-Signature-256: sha256=<hex>`, HMAC-SHA256 du corps
// BRUT avec le secret de l'app. Comparaison à temps constant ; une signature de mauvaise longueur est comparée à un
// tampon de remplissage (même durée d'exécution, résultat faux). Rien n'est lu dans le corps avant ce contrôle.
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Secret } from '../psp/secret';

export type MetaSignatureVerdict = 'OK' | 'MISSING' | 'MALFORMED' | 'INVALID';

const HEADER = /^sha256=([0-9a-fA-F]{64})$/;

export function computeMetaSignature(rawBody: Buffer, appSecret: Secret): string {
  return createHmac('sha256', appSecret.reveal()).update(rawBody).digest('hex');
}

export function verifyMetaSignature(
  header: string | string[] | undefined,
  rawBody: Buffer,
  appSecret: Secret,
): MetaSignatureVerdict {
  const value = Array.isArray(header) ? header[0] : header;
  if (value === undefined || value.trim() === '') return 'MISSING';
  const match = HEADER.exec(value.trim());
  if (match === null) return 'MALFORMED';
  const expected = Buffer.from(computeMetaSignature(rawBody, appSecret), 'hex');
  const received = Buffer.from(match[1]!, 'hex');
  return timingSafeEqual(expected, received) ? 'OK' : 'INVALID';
}

/** Compare deux textes secrets à temps constant (empreintes de même longueur). */
export function secretsEqual(a: string, b: string): boolean {
  const ha = createHmac('sha256', 'whatsapp-verify').update(a).digest();
  const hb = createHmac('sha256', 'whatsapp-verify').update(b).digest();
  return timingSafeEqual(ha, hb);
}
