// Sécurité : garde des écritures du relais (NFR-003). Une écriture exige une authentification de moins de
// 5 min ; `auth_time` absent ou trop ancien refuse (jamais d'acceptation par défaut). La garde passe AVANT la
// lecture du corps et AVANT tout appel à l'API. À faire relire par une personne.
import { isRecentAuth } from '../auth/reauth';
import type { StaffSession } from '../session/store';

export type WriteCheck = { ok: true } | { ok: false; code: 'REAUTH_REQUIRED' };

/** `now` en ms epoch. */
export function checkWrite(session: Pick<StaffSession, 'authTime'>, now: number): WriteCheck {
  return isRecentAuth(session.authTime, now)
    ? { ok: true }
    : { ok: false, code: 'REAUTH_REQUIRED' };
}
