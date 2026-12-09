// Sécurité : retour de Keycloak. Vérifie state, nonce, PKCE et id_token (iss, aud, signature) par la bibliothèque ;
// crée la session et pose le cookie opaque. Aucun jeton dans la réponse. Le `purpose` vient de la base (jamais de
// l'URL). Réauthentification : `auth_time` OBLIGATOIRE et ≤ 300 s, même `sub` (sinon la session est supprimée),
// session visée = celle du cookie présent ; `createdAt` inchangé. Le repli « auth_time absent → maintenant » ne
// vaut que pour la connexion. À faire relire par une personne.
import { NextRequest, NextResponse } from 'next/server';
import * as client from 'openid-client';
import { getBoConfig } from '@/server/config';
import { IdpUnavailableError, getOidcConfiguration } from '@/server/auth/oidc';
import { getPendingLoginStore } from '@/server/auth/pending-login';
import { REAUTH_DONE_PATH, isRecentAuth } from '@/server/auth/reauth';
import { htmlPage, idpUnavailablePage } from '@/server/auth/pages';
import { logAuth } from '@/server/auth/log';
import { withLoginLocale } from '@/server/auth/return-to';
import {
  LOGIN_COOKIE,
  SESSION_COOKIE,
  clearedCookieOptions,
  sessionCookieOptions,
} from '@/server/session/cookie';
import { getSessionStore } from '@/server/session/store';

function refuse(reason: string): NextResponse {
  logAuth('login_failed', { reason });
  const response = htmlPage(
    400,
    'La connexion a échoué. Recommencez.',
    'Sign-in failed. Please start again.',
    '/fr/login',
  );
  response.cookies.set(LOGIN_COOKIE, '', clearedCookieOptions());
  return response;
}

/**
 * Retour de connexion sans suite possible (connexion en cours déjà consommée, ou `state` d'une autre connexion) alors
 * que le navigateur a DÉJÀ une session valide : cas d'un second retour de Keycloak (deux onglets de connexion,
 * rechargement de la page Keycloak). Rien n'est échangé ni créé ; on mène à la page visée au lieu de la page d'échec.
 * L'échec reste journalisé. Sans session valide, la page d'échec reste la règle.
 */
async function signedInLanding(
  request: NextRequest,
  reason: string,
  returnTo: string,
  publicUrl: string,
): Promise<NextResponse | undefined> {
  const sid = request.cookies.get(SESSION_COOKIE)?.value;
  if (!sid || (await getSessionStore().get(sid)) === undefined) return undefined;
  logAuth('login_failed', { reason: `${reason}:already_signed_in` });
  const response = NextResponse.redirect(new URL(returnTo, publicUrl), 303);
  response.cookies.set(LOGIN_COOKIE, '', clearedCookieOptions());
  response.headers.set('cache-control', 'no-store');
  return response;
}

function refuseReauth(reason: string): NextResponse {
  logAuth('login_failed', { reason });
  const response = htmlPage(
    400,
    "L'authentification a échoué. Fermez cette fenêtre et recommencez.",
    'Authentication failed. Close this window and try again.',
    '/auth/reauth',
  );
  response.cookies.set(LOGIN_COOKIE, '', clearedCookieOptions());
  return response;
}

function sessionClosedPage(): NextResponse {
  const response = htmlPage(
    403,
    'Session fermée : ce compte diffère de celui de la session. Reconnectez-vous.',
    'Session closed: this account differs from the session account. Please sign in again.',
    '/fr/login',
  );
  response.cookies.set(LOGIN_COOKIE, '', clearedCookieOptions());
  response.cookies.set(SESSION_COOKIE, '', clearedCookieOptions());
  return response;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const config = getBoConfig();
  const loginKey = request.cookies.get(LOGIN_COOKIE)?.value;
  const pending = loginKey ? await getPendingLoginStore().take(loginKey) : undefined;
  if (!pending) {
    return (
      (await signedInLanding(request, 'no_pending_login', '/fr', config.publicUrl)) ??
      refuse('no_pending_login')
    );
  }
  if (request.nextUrl.searchParams.has('error')) return refuse('idp_error');

  let oidc: client.Configuration;
  try {
    oidc = await getOidcConfiguration(config);
  } catch (err) {
    if (!(err instanceof IdpUnavailableError)) throw err;
    logAuth('idp_unavailable', { reason: 'discovery_failed' });
    return idpUnavailablePage(`/${pending.locale}/login`);
  }

  // URL courante reconstruite depuis `publicUrl` : jamais depuis Host ni X-Forwarded-*.
  const currentUrl = new URL(`${config.publicUrl}/auth/callback${request.nextUrl.search}`);

  let subject: string | undefined;
  let tokens: Awaited<ReturnType<typeof client.authorizationCodeGrant>>;
  try {
    tokens = await client.authorizationCodeGrant(oidc, currentUrl, {
      pkceCodeVerifier: pending.codeVerifier,
      expectedState: pending.state,
      expectedNonce: pending.nonce,
      idTokenExpected: true,
    });
    subject = tokens.claims()?.sub;
  } catch (err) {
    const reason = `exchange_failed:${(err as { code?: string } | null)?.code ?? 'unknown'}`;
    if (pending.purpose === 'login') {
      const landing = await signedInLanding(request, reason, pending.returnTo, config.publicUrl);
      if (landing) return landing;
    }
    return refuse(reason);
  }
  if (!subject) return refuse('no_subject');
  const authTimeClaim = tokens.claims()?.auth_time;
  const authTimeMs =
    typeof authTimeClaim === 'number' && Number.isFinite(authTimeClaim)
      ? authTimeClaim * 1000
      : undefined;

  const store = getSessionStore();

  if (pending.purpose === 'reauth') {
    const sid = request.cookies.get(SESSION_COOKIE)?.value;
    if (!pending.sessionId || !sid || sid !== pending.sessionId) {
      return refuseReauth('reauth_session_mismatch');
    }
    const current = await store.get(sid);
    if (!current) return refuseReauth('reauth_session_gone');
    if (subject !== current.subject) {
      await store.delete(sid);
      logAuth('logout', { sub: current.subject, reason: 'reauth_subject_mismatch' });
      return sessionClosedPage();
    }
    // auth_time obligatoire : absent, non numérique ou ancien → refus, session inchangée.
    if (authTimeMs === undefined) return refuseReauth('reauth_auth_time_missing');
    if (!isRecentAuth(authTimeMs, Date.now())) return refuseReauth('reauth_auth_time_stale');
    await store.update(sid, {
      accessToken: tokens.access_token,
      accessTokenExpiresAt: Date.now() + (tokens.expires_in ?? 300) * 1000,
      ...(tokens.refresh_token === undefined ? {} : { refreshToken: tokens.refresh_token }),
      ...(tokens.id_token === undefined ? {} : { idToken: tokens.id_token }),
      authTime: authTimeMs,
    });
    logAuth('login_success', { sub: subject, reason: 'reauth' });
    const done = NextResponse.redirect(new URL(REAUTH_DONE_PATH, config.publicUrl), 302);
    done.cookies.set(LOGIN_COOKIE, '', clearedCookieOptions());
    done.headers.set('cache-control', 'no-store');
    return done;
  }

  // Pas de fixation de session : toute session précédente du navigateur est supprimée.
  const previous = request.cookies.get(SESSION_COOKIE)?.value;
  if (previous) await store.delete(previous);

  const session = await store.create({
    accessToken: tokens.access_token,
    accessTokenExpiresAt: Date.now() + (tokens.expires_in ?? 300) * 1000,
    refreshToken: tokens.refresh_token,
    idToken: tokens.id_token,
    subject,
    // Connexion seulement : auth_time du jeton ; absent → maintenant (la connexion vient d'avoir lieu).
    authTime: authTimeMs ?? Date.now(),
  });
  logAuth('login_success', { sub: subject });

  // Langue choisie sur la page de connexion (claim `locale` de l'id_token vérifié) : liste fermée, chemin validé.
  const landing = withLoginLocale(pending.returnTo, tokens.claims()?.locale);
  const response = NextResponse.redirect(new URL(landing, config.publicUrl), 302);
  response.cookies.set(LOGIN_COOKIE, '', clearedCookieOptions());
  response.cookies.set(SESSION_COOKIE, session.id, sessionCookieOptions());
  response.headers.set('cache-control', 'no-store');
  return response;
}
