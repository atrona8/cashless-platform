// 1. Pose sur chaque réponse la CSP à nonce (un nonce de 128 bits par requête) et transmet `x-nonce` et la CSP
//    aux composants serveur. Un `x-nonce`, une CSP ou un `x-pathname` envoyés par le client sont toujours écrasés.
// 2. Page sans préfixe de langue → `/fr…` (307) ; pose `x-pathname` (chemin + requête) pour le gabarit `(staff)`.
//    Le relais `/api/**`, les routes `/auth/**` et les fichiers avec extension ne sont jamais redirigés.
import { NextResponse, type NextRequest } from 'next/server';
import { buildCsp, generateNonce } from '@/server/security/csp';
import type { BoConfig } from '@/server/config';
import { LOCALE_PREFIX_STRICT } from '@/lib/i18n/locales';

// Runtime Edge : `server/config.ts` n'y tourne pas, on lit BO_ENV ici. Toute valeur inconnue ou absente vaut
// `production` (sans `unsafe-eval`).
function currentEnv(): BoConfig['env'] {
  const v = process.env.BO_ENV;
  return v === 'development' || v === 'test' ? v : 'production';
}

const NO_REDIRECT = /^\/(api|auth|_next)(\/|$)|\.[^/]*$/;

export function middleware(request: NextRequest): NextResponse {
  const nonce = generateNonce();
  const csp = buildCsp(nonce, currentEnv());
  const { pathname, search } = request.nextUrl;

  if (!NO_REDIRECT.test(pathname) && !LOCALE_PREFIX_STRICT.test(pathname)) {
    const target = request.nextUrl.clone();
    target.pathname = pathname === '/' ? '/fr' : `/fr${pathname}`;
    const redirect = NextResponse.redirect(target, 307);
    redirect.headers.set('Content-Security-Policy', csp);
    return redirect;
  }
  const headers = new Headers(request.headers);
  headers.set('x-pathname', pathname + search);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
