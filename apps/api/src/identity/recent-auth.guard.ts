// Réauthentification récente côté API (mission 14f, WP05 ; décision du porteur du 07/12/2026, NFR-003).
// Lit `auth_time` du jeton d'accès VÉRIFIÉ (`req.principal.authTime`, posé par la garde d'authentification à partir
// des revendications vérifiées, jamais d'un en-tête). Mêmes bornes que le relais du back-office
// (`apps/back-office/src/server/auth/reauth.ts`) : absent, non numérique, plus vieux que 300 s ou plus de 60 s dans le
// futur → `401 REAUTH_REQUIRED`. L'absence n'est JAMAIS une acceptation.
// Garde de méthode : elle s'exécute avant les intercepteurs (idempotence comprise) et avant le contrôleur : aucun
// effet, aucune clé d'idempotence consommée. Posée seulement sur les routes qui l'annoncent (`@RequireRecentAuth()`).
// À faire relire par une personne.
import {
  applyDecorators,
  Injectable,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ProblemException } from '../errors/problem';
import { requestPrincipal, type PrincipalRequest } from './principal';

export const REAUTH_MAX_AGE_SECONDS = 300;
export const AUTH_TIME_FUTURE_TOLERANCE_SECONDS = 60;

/** `authTime` en secondes epoch, `nowMs` en ms. Vrai si −60 s ≤ now − authTime ≤ 300 s. */
export function isRecentAuthTime(authTime: unknown, nowMs: number): boolean {
  if (typeof authTime !== 'number' || !Number.isFinite(authTime)) return false;
  const ageSeconds = (nowMs - authTime * 1000) / 1000;
  if (ageSeconds < -AUTH_TIME_FUTURE_TOLERANCE_SECONDS) return false;
  return ageSeconds <= REAUTH_MAX_AGE_SECONDS;
}

@Injectable()
export class RecentAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const req = context.switchToHttp().getRequest<PrincipalRequest>();
    const principal = requestPrincipal(req);
    if (!isRecentAuthTime(principal.authTime, Date.now()))
      throw new ProblemException('REAUTH_REQUIRED', { status: 401 });
    return true;
  }
}

/** Exige une authentification récente sur la route (après la garde globale d'authentification). */
export const RequireRecentAuth = (): MethodDecorator & ClassDecorator =>
  applyDecorators(UseGuards(RecentAuthGuard));
