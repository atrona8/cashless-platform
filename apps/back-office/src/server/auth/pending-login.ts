// Sécurité : connexion en cours (state, nonce, vérificateur PKCE) gardée côté serveur 10 min, lue UNE seule fois.
// Rien de tout cela ne part dans un cookie lisible ni dans un journal. À faire relire par une personne.
import { randomBytes } from 'node:crypto';

export interface PendingLogin {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
  locale: 'fr' | 'en';
  createdAt: number;
}

export const PENDING_TTL_MS = 10 * 60_000;
export const MAX_PENDING = 1_000;

declare global {
  var __boPendingLogins: Map<string, PendingLogin> | undefined;
}

function pendings(): Map<string, PendingLogin> {
  globalThis.__boPendingLogins ??= new Map();
  return globalThis.__boPendingLogins;
}

export function createPendingLogin(
  data: Omit<PendingLogin, 'createdAt'>,
  now = Date.now(),
): string {
  const map = pendings();
  for (const [k, v] of map) if (now - v.createdAt > PENDING_TTL_MS) map.delete(k);
  while (map.size >= MAX_PENDING) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
  const key = randomBytes(32).toString('base64url');
  map.set(key, { ...data, createdAt: now });
  return key;
}

/** Lecture à usage unique : l'entrée est supprimée dès la première lecture. */
export function consumePendingLogin(
  key: string | undefined,
  now = Date.now(),
): PendingLogin | undefined {
  if (!key) return undefined;
  const map = pendings();
  const value = map.get(key);
  map.delete(key);
  if (!value || now - value.createdAt > PENDING_TTL_MS) return undefined;
  return value;
}
