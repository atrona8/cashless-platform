// Refus définitif de l'API, au sens de l'idempotence (`apps/api/src/idempotency/idempotency.interceptor.ts`,
// `onError`) : un 4xx est enregistré sous la clé et rejoué à l'identique ; une saisie corrigée doit donc partir avec
// une nouvelle clé. Tout le reste garde la même clé, sinon une écriture déjà faite (ou en cours) pourrait être
// refaite : réauthentification (401), délai ou cadence (408, 425, 429), 5xx, erreur réseau (status 0), et
// `409 IDEMPOTENCY_KEY_IN_PROGRESS` (la première requête n'est pas finie ; sa réponse n'est rendue qu'à la même clé).
// Revue post-fusion de la 14e, constat I-1 : une seule règle pour tous les formulaires. À faire relire par une personne.
import type { ApiFailure } from './bff-client';

const RETRYABLE_STATUSES = new Set([401, 408, 425, 429]);
const RETRYABLE_CODES = new Set(['IDEMPOTENCY_KEY_IN_PROGRESS', 'REAUTH_REQUIRED']);

export function isDefinitiveRefusal(f: Pick<ApiFailure, 'status' | 'code'>): boolean {
  if (f.status < 400 || f.status > 499) return false;
  if (RETRYABLE_STATUSES.has(f.status)) return false;
  return !RETRYABLE_CODES.has(f.code);
}
