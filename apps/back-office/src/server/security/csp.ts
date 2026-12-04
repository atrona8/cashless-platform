// Politique de sécurité du navigateur (CSP) du back-office, `contracts/session.md` § CSP.
// Module pur et compatible runtime Edge : aucune lecture d'environnement, aucun import Node.
import type { BoConfig } from '@/server/config';

// 16 octets en base64 : 22 caractères + « == ». Rien d'autre ne peut entrer dans l'en-tête.
const NONCE_RE = /^[A-Za-z0-9+/]{22}==$/;

/** Nonce de 128 bits (16 octets aléatoires, base64), à générer à chaque requête. */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

/** Construit l'en-tête `Content-Security-Policy`. `'unsafe-eval'` seulement hors production. */
export function buildCsp(nonce: string, env: BoConfig['env']): string {
  if (!NONCE_RE.test(nonce)) throw new Error('nonce CSP invalide (base64 de 16 octets attendu)');
  const scriptSrc = ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"];
  if (env !== 'production') scriptSrc.push("'unsafe-eval'");
  return [
    "default-src 'self'",
    `script-src ${scriptSrc.join(' ')}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}
