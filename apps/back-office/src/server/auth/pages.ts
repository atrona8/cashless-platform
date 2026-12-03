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
