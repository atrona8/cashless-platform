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

export function htmlPage(
  status: number,
  fr: string,
  en: string,
  retryHref: string,
  headers: Record<string, string> = {},
): NextResponse {
  const href = escapeHtml(retryHref);
  const body =
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Cashless</title></head>` +
    `<body style="font-family:sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem">` +
    `<p>${escapeHtml(fr)}</p><p lang="en">${escapeHtml(en)}</p>` +
    `<p><a href="${href}">Réessayer / Try again</a></p></body></html>`;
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
 * en ligne (CSP).
 */
export function logoutRelayPage(target: URL): NextResponse {
  const href = escapeHtml(target.href);
  const body =
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Cashless</title>` +
    `<meta name="referrer" content="no-referrer">` +
    `<meta http-equiv="refresh" content="0;url=${href}"></head><body>` +
    `<p>Déconnexion en cours…</p><p lang="en">Signing out…</p>` +
    `<p><a href="${href}">Continuer / Continue</a></p></body></html>`;
  return new NextResponse(body, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
    },
  });
}
