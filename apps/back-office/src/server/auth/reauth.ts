// Sécurité : authentification récente (NFR-003). `auth_time` doit être PRÉSENT et récent ; l'absence n'est
// jamais une acceptation. Un `auth_time` dans le futur de plus de 60 s est refusé. À faire relire par une personne.

export const REAUTH_MAX_AGE_SECONDS = 300;
export const AUTH_TIME_FUTURE_TOLERANCE_MS = 60_000;

/** `authTime` et `now` en ms epoch. Vrai si 0 ≤ now − authTime ≤ 300 s (tolérance de 60 s vers le futur). */
export function isRecentAuth(authTime: number | undefined, now: number): boolean {
  if (typeof authTime !== 'number' || !Number.isFinite(authTime)) return false;
  const age = now - authTime;
  if (age < -AUTH_TIME_FUTURE_TOLERANCE_MS) return false;
  return age <= REAUTH_MAX_AGE_SECONDS * 1000;
}

/** Type du message envoyé à la page d'origine ; WP04 l'écoute (littéral partagé). Aucune autre donnée. */
export const REAUTH_DONE_MESSAGE_TYPE = 'bo-reauth-done';
/** Chemin fixe de retour de la réauthentification : aucun paramètre de l'URL n'est repris. */
export const REAUTH_DONE_PATH = '/auth/reauth/done';
