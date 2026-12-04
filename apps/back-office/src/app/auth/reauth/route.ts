// Sécurité : début de la réauthentification (NFR-003). Session valide exigée (sinon 401, aucune redirection).
// La connexion en cours porte `purpose = 'reauth'` et l'identifiant de la session ; `returnTo` est FIXE
// (aucun paramètre de l'URL n'est repris). `prompt=login` + `max_age=300` : le mot de passe est redemandé.
// À faire relire par une personne.
import { NextRequest, NextResponse } from 'next/server';
import * as client from 'openid-client';
import { getBoConfig } from '@/server/config';
import {
  IdpUnavailableError,
  buildAuthorizationRequestUrl,
  getOidcConfiguration,
} from '@/server/auth/oidc';
import { clientIp } from '@/server/auth/client-ip';
import { getPendingLoginStore, PENDING_TTL_MS } from '@/server/auth/pending-login';
import { htmlPage, idpUnavailablePage } from '@/server/auth/pages';
import { logAuth } from '@/server/auth/log';
import { REAUTH_DONE_PATH, REAUTH_MAX_AGE_SECONDS } from '@/server/auth/reauth';
import { LOGIN_COOKIE, SESSION_COOKIE, loginCookieOptions } from '@/server/session/cookie';
import { getSessionStore } from '@/server/session/store';

export async function GET(request: NextRequest): Promise<NextResponse> {
  const config = getBoConfig();
  const sid = request.cookies.get(SESSION_COOKIE)?.value;
  const session = sid ? await getSessionStore().get(sid) : undefined;
  if (!sid || !session) {
    return htmlPage(
      401,
      'Votre session a expiré. Reconnectez-vous.',
      'Your session has expired. Please sign in again.',
      '/fr/login',
    );
  }

  let oidc: client.Configuration;
  try {
    oidc = await getOidcConfiguration(config);
  } catch (err) {
    if (!(err instanceof IdpUnavailableError)) throw err;
    logAuth('idp_unavailable', { reason: 'discovery_failed' });
    return idpUnavailablePage('/auth/reauth');
  }

  const pendings = getPendingLoginStore();
  const previous = request.cookies.get(LOGIN_COOKIE)?.value;
  if (previous) await pendings.take(previous);

  const codeVerifier = client.randomPKCECodeVerifier();
  const state = client.randomState();
  const nonce = client.randomNonce();
  const codeChallenge = await client.calculatePKCECodeChallenge(codeVerifier);
  const put = await pendings.put(
    {
      state,
      nonce,
      codeVerifier,
      returnTo: REAUTH_DONE_PATH,
      locale: 'fr',
      purpose: 'reauth',
      sessionId: sid,
      createdAt: Date.now(),
    },
    clientIp(request, config.trustedProxyHops),
  );
  if (put === 'limit') {
    logAuth('login_failed', { reason: 'pending_limit' });
    return htmlPage(
      429,
      'Trop de connexions en cours depuis cette adresse. Réessayez dans quelques minutes.',
      'Too many sign-in attempts in progress from this address. Please try again in a few minutes.',
      '/auth/reauth',
      { 'retry-after': String(PENDING_TTL_MS / 1000) },
    );
  }

  const url = buildAuthorizationRequestUrl(oidc, {
    redirectUri: `${config.publicUrl}/auth/callback`,
    codeChallenge,
    state,
    nonce,
    locale: 'fr',
    reauthMaxAgeSeconds: REAUTH_MAX_AGE_SECONDS,
  });
  const response = NextResponse.redirect(url, 302);
  response.cookies.set(LOGIN_COOKIE, state, loginCookieOptions());
  response.headers.set('cache-control', 'no-store');
  return response;
}
