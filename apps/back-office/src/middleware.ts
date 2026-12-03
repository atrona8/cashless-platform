// Préfixe de langue manquant → `/fr…` (307) ; pose `x-pathname` (chemin + requête) pour le gabarit `(staff)`,
// qui s'en sert pour `returnTo`. L'en-tête est toujours réécrit : une valeur envoyée par le client est écrasée.
import { NextResponse, type NextRequest } from 'next/server';

export function middleware(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  if (!/^\/(fr|en)(\/|$)/.test(pathname)) {
    const target = request.nextUrl.clone();
    target.pathname = pathname === '/' ? '/fr' : `/fr${pathname}`;
    return NextResponse.redirect(target, 307);
  }
  const headers = new Headers(request.headers);
  headers.set('x-pathname', pathname + search);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ['/((?!api(?:/|$)|auth(?:/|$)|_next(?:/|$)|.*\\..*).*)'],
};
