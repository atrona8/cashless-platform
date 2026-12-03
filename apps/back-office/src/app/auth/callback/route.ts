// Sécurité : retour de Keycloak. Vérifie state, nonce, PKCE et id_token (iss, aud, signature) par la bibliothèque ;
// crée la session et pose le cookie opaque. Aucun jeton dans la réponse. À faire relire par une personne.
import { NextRequest, NextResponse } from 'next/server';
import * as client from 'openid-client';
import { getBoConfig } from '@/server/config';
import { IdpUnavailableError, getOidcConfiguration } from '@/server/auth/oidc';
import { consumePendingLogin } from '@/server/auth/pending-login';
import { htmlPage, idpUnavailablePage } from '@/server/auth/pages';
import { logAuth } from '@/server/auth/log';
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

export async function GET(request: NextRequest): Promise<NextResponse> {
  const config = getBoConfig();
  const pending = consumePendingLogin(request.cookies.get(LOGIN_COOKIE)?.value);
  if (!pending) return refuse('no_pending_login');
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
    return refuse(`exchange_failed:${(err as { code?: string } | null)?.code ?? 'unknown'}`);
  }
  if (!subject) return refuse('no_subject');

  const store = getSessionStore();
  // Pas de fixation de session : toute session précédente du navigateur est supprimée.
  const previous = request.cookies.get(SESSION_COOKIE)?.value;
  if (previous) store.delete(previous);

  const session = store.create({
    accessToken: tokens.access_token,
    accessTokenExpiresAt: Date.now() + (tokens.expires_in ?? 300) * 1000,
    refreshToken: tokens.refresh_token,
    idToken: tokens.id_token,
    subject,
  });
  logAuth('login_success', { sub: subject });

  const response = NextResponse.redirect(new URL(pending.returnTo, config.publicUrl), 302);
  response.cookies.set(LOGIN_COOKIE, '', clearedCookieOptions());
  response.cookies.set(SESSION_COOKIE, session.id, sessionCookieOptions());
  response.headers.set('cache-control', 'no-store');
  return response;
}
