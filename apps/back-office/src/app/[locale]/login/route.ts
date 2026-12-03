// Sécurité : début de la connexion (code + PKCE S256 + state + nonce). Les valeurs secrètes restent côté
// serveur ; URL de retour issue de `publicUrl` seulement. À faire relire par une personne.
import { NextRequest, NextResponse } from 'next/server';
import * as client from 'openid-client';
import { getBoConfig } from '@/server/config';
import { IdpUnavailableError, getOidcConfiguration } from '@/server/auth/oidc';
import { consumePendingLogin, createPendingLogin } from '@/server/auth/pending-login';
import { idpUnavailablePage } from '@/server/auth/pages';
import { logAuth } from '@/server/auth/log';
import { safeReturnTo } from '@/server/auth/return-to';
import { LOGIN_COOKIE, loginCookieOptions } from '@/server/session/cookie';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ locale: string }> },
): Promise<NextResponse> {
  const { locale } = await context.params;
  if (locale !== 'fr' && locale !== 'en') return new NextResponse('Not found', { status: 404 });

  const config = getBoConfig();
  const returnTo = safeReturnTo(request.nextUrl.searchParams.get('returnTo'), locale);
  const retryHref = `/${locale}/login?returnTo=${encodeURIComponent(returnTo)}`;

  let oidc: client.Configuration;
  try {
    oidc = await getOidcConfiguration(config);
  } catch (err) {
    if (!(err instanceof IdpUnavailableError)) throw err;
    logAuth('idp_unavailable', { reason: 'discovery_failed' });
    return idpUnavailablePage(retryHref);
  }

  // Une connexion déjà en cours dans ce navigateur est abandonnée.
  consumePendingLogin(request.cookies.get(LOGIN_COOKIE)?.value);

  const codeVerifier = client.randomPKCECodeVerifier();
  const state = client.randomState();
  const nonce = client.randomNonce();
  const codeChallenge = await client.calculatePKCECodeChallenge(codeVerifier);
  const key = createPendingLogin({ state, nonce, codeVerifier, returnTo, locale });

  const url = client.buildAuthorizationUrl(oidc, {
    redirect_uri: `${config.publicUrl}/auth/callback`,
    scope: 'openid profile email',
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    state,
    nonce,
    ui_locales: locale,
  });

  const response = NextResponse.redirect(url, 302);
  response.cookies.set(LOGIN_COOKIE, key, loginCookieOptions());
  response.headers.set('cache-control', 'no-store');
  return response;
}
