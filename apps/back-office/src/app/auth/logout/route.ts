// Sécurité : déconnexion en POST seulement, avec contrôle d'`Origin` (anti-CSRF) ; la session locale est
// supprimée même si Keycloak est injoignable. À faire relire par une personne.
import { NextRequest, NextResponse } from 'next/server';
import * as client from 'openid-client';
import { getBoConfig } from '@/server/config';
import { getOidcConfiguration } from '@/server/auth/oidc';
import { logAuth } from '@/server/auth/log';
import { logoutRelayPage } from '@/server/auth/pages';
import { SESSION_COOKIE, clearedCookieOptions } from '@/server/session/cookie';
import { getSessionStore } from '@/server/session/store';
import { DEFAULT_LOCALE, isLocale, type Locale } from '@/lib/i18n/locales';

export function GET(): NextResponse {
  return new NextResponse('Method Not Allowed', { status: 405, headers: { allow: 'POST' } });
}

async function readLocale(request: NextRequest): Promise<Locale> {
  try {
    const form = await request.formData();
    const value = form.get('locale');
    return typeof value === 'string' && isLocale(value) ? value : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const config = getBoConfig();
  if (request.headers.get('origin') !== new URL(config.publicUrl).origin) {
    return new NextResponse('Forbidden', { status: 403 });
  }
  const locale = await readLocale(request);
  const loginUrl = new URL(`/${locale}/login`, config.publicUrl);

  const sid = request.cookies.get(SESSION_COOKIE)?.value;
  const session = sid ? await getSessionStore().get(sid) : undefined;
  if (sid) await getSessionStore().delete(sid);
  if (session) logAuth('logout', { sub: session.subject });

  // Fin de session Keycloak sans `id_token_hint` (aucun jeton ne quitte le serveur, ADR-312) : `client_id` et
  // l'adresse de retour enregistrée suffisent ; Keycloak demande une confirmation. La navigation vers Keycloak
  // part d'une page de relais : une redirection 303 hors origine depuis le formulaire est bloquée par la CSP
  // (`form-action 'self'`).
  let response: NextResponse = NextResponse.redirect(loginUrl, 303);
  if (session) {
    try {
      const oidc = await getOidcConfiguration(config);
      response = logoutRelayPage(
        client.buildEndSessionUrl(oidc, {
          client_id: config.oidcClientId,
          post_logout_redirect_uri: loginUrl.href,
        }),
      );
    } catch {
      logAuth('idp_unavailable', { reason: 'end_session_unavailable' });
    }
  }

  response.cookies.set(SESSION_COOKIE, '', clearedCookieOptions());
  response.headers.set('cache-control', 'no-store');
  return response;
}
