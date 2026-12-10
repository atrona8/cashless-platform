// Sécurité : pages d'erreur d'authentification, sans détail technique ni valeur reçue ; échappement HTML.
// À faire relire par une personne.
import { NextResponse } from 'next/server';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Feuille servie par l'application (`public/auth-pages.css`) : la CSP refuse tout style en ligne.
const HEAD =
  '<!doctype html><html lang="fr"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1"><title>Xaamga</title>' +
  '<link rel="stylesheet" href="/auth-pages.css">';
const BRAND =
  '<p class="brand"><img src="/brand/xaamga-ticket.png" alt="xaamga Ticket" width="200" height="53"></p>';

export function htmlPage(
  status: number,
  fr: string,
  en: string,
  retryHref: string,
  headers: Record<string, string> = {},
): NextResponse {
  const href = escapeHtml(retryHref);
  const body =
    `${HEAD}</head><body><main>${BRAND}` +
    `<p>${escapeHtml(fr)}</p><p lang="en">${escapeHtml(en)}</p>` +
    `<a class="action" href="${href}">Réessayer / Try again</a></main></body></html>`;
  return new NextResponse(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      ...headers,
    },
  });
}

export function idpUnavailablePage(retryHref: string): NextResponse {
  return htmlPage(
    503,
    "Le serveur d'identité est injoignable. Réessayez dans un instant.",
    'The identity server is unreachable. Please try again shortly.',
    retryHref,
  );
}

/**
 * Page de relais vers la fin de session de Keycloak (déconnexion). Une redirection 303 depuis le formulaire de
 * déconnexion vers une autre origine est bloquée par `form-action 'self'` (CSP) : la navigation vers Keycloak
 * part donc de cette page (meta refresh, plus un lien de secours), qui n'est pas une soumission de formulaire.
 * L'URL ne porte AUCUN jeton (pas d'`id_token_hint`, ADR-312) : Keycloak demande une confirmation. Aucun style
 * en ligne (CSP) : feuille `public/auth-pages.css`.
 */
export function logoutRelayPage(target: URL): NextResponse {
  const href = escapeHtml(target.href);
  const body =
    `${HEAD}<meta name="referrer" content="no-referrer">` +
    `<meta http-equiv="refresh" content="0;url=${href}"></head><body><main>${BRAND}` +
    `<p>Déconnexion en cours…</p><p lang="en">Signing out…</p>` +
    `<a class="action" href="${href}">Continuer / Continue</a></main></body></html>`;
  return new NextResponse(body, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
    },
  });
}
