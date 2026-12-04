// Sécurité : déconnexion en POST seulement, avec contrôle d'`Origin` (anti-CSRF) ; la session locale est
// supprimée même si Keycloak est injoignable. À faire relire par une personne.
import { NextRequest, NextResponse } from 'next/server';
import * as client from 'openid-client';
import { getBoConfig } from '@/server/config';
import { getOidcConfiguration } from '@/server/auth/oidc';
import { logAuth } from '@/server/auth/log';
import { SESSION_COOKIE, clearedCookieOptions } from '@/server/session/cookie';
import { getSessionStore } from '@/server/session/store';

export function GET(): NextResponse {
  return new NextResponse('Method Not Allowed', { status: 405, headers: { allow: 'POST' } });
}

async function readLocale(request: NextRequest): Promise<'fr' | 'en'> {
  try {
    const form = await request.formData();
    return form.get('locale') === 'en' ? 'en' : 'fr';
  } catch {
    return 'fr';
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

  let target = loginUrl;
  if (session?.idToken) {
    try {
      const oidc = await getOidcConfiguration(config);
      target = client.buildEndSessionUrl(oidc, {
        id_token_hint: session.idToken,
        post_logout_redirect_uri: loginUrl.href,
      });
    } catch {
      logAuth('idp_unavailable', { reason: 'end_session_unavailable' });
    }
  }

  const response = NextResponse.redirect(target, 303);
  response.cookies.set(SESSION_COOKIE, '', clearedCookieOptions());
  response.headers.set('cache-control', 'no-store');
  return response;
}
