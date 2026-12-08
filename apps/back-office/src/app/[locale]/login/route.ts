// Sécurité : début de la connexion (code + PKCE S256 + state + nonce). Les valeurs secrètes restent côté
// serveur ; URL de retour issue de `publicUrl` seulement. Plafond de 20 connexions en cours par adresse :
// la 21e reçoit 429 sans redirection. Le cookie de connexion (HttpOnly) lie le navigateur au `state`.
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
import { isLocale } from '@/lib/i18n/locales';
import { htmlPage, idpUnavailablePage } from '@/server/auth/pages';
import { logAuth } from '@/server/auth/log';
import { safeReturnTo } from '@/server/auth/return-to';
import { LOGIN_COOKIE, loginCookieOptions } from '@/server/session/cookie';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ locale: string }> },
): Promise<NextResponse> {
  const { locale } = await context.params;
  if (!isLocale(locale)) return new NextResponse('Not found', { status: 404 });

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

  const pendings = getPendingLoginStore();
  // Une connexion déjà en cours dans ce navigateur est abandonnée.
  const previous = request.cookies.get(LOGIN_COOKIE)?.value;
  if (previous) await pendings.take(previous);

  const codeVerifier = client.randomPKCECodeVerifier();
  const state = client.randomState();
  const nonce = client.randomNonce();
  const codeChallenge = await client.calculatePKCECodeChallenge(codeVerifier);
  const ip = clientIp(request, config.trustedProxyHops);
  const put = await pendings.put(
    { state, nonce, codeVerifier, returnTo, locale, purpose: 'login', createdAt: Date.now() },
    ip,
  );
  if (put === 'limit') {
    logAuth('login_failed', { reason: 'pending_limit' });
    return htmlPage(
      429,
      'Trop de connexions en cours depuis cette adresse. Réessayez dans quelques minutes.',
      'Too many sign-in attempts in progress from this address. Please try again in a few minutes.',
      retryHref,
      { 'retry-after': String(PENDING_TTL_MS / 1000) },
    );
  }

  const url = buildAuthorizationRequestUrl(oidc, {
    redirectUri: `${config.publicUrl}/auth/callback`,
    codeChallenge,
    state,
    nonce,
    locale,
  });

  const response = NextResponse.redirect(url, 302);
  response.cookies.set(LOGIN_COOKIE, state, loginCookieOptions());
  response.headers.set('cache-control', 'no-store');
  return response;
}
