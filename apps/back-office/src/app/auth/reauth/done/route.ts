// Sécurité : page de fin de réauthentification. Le script prévient la page d'origine (`window.opener`) par
// `postMessage` vers `location.origin` SEULEMENT (jamais '*'), sans aucune donnée, puis ferme la fenêtre.
// Le nonce CSP vient de l'en-tête de requête `x-nonce` posé par `src/middleware.ts` (WP03) ; sans nonce
// valable, le script n'est émis que hors production (test unitaire, développement sans middleware). En
// production sans nonce la page ne contient AUCUN script (la CSP le bloquerait de toute façon).
// À faire relire par une personne.
import { NextRequest, NextResponse } from 'next/server';
import { getBoConfig } from '@/server/config';
import { REAUTH_DONE_MESSAGE_TYPE } from '@/server/auth/reauth';

const NONCE_PATTERN = /^[A-Za-z0-9+/_=-]{16,128}$/;

export function GET(request: NextRequest): NextResponse {
  const header = request.headers.get('x-nonce');
  const nonce = header !== null && NONCE_PATTERN.test(header) ? header : undefined;
  const scriptAllowed =
    nonce !== undefined || (header === null && getBoConfig().env !== 'production');
  const script = scriptAllowed
    ? `<script${nonce === undefined ? '' : ` nonce="${nonce}"`}>` +
      `window.opener?.postMessage({ type: '${REAUTH_DONE_MESSAGE_TYPE}' }, location.origin); ` +
      `window.close();</script>`
    : '';
  const body =
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Cashless</title></head>` +
    `<body style="font-family:sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem">` +
    `<p>Authentification confirmée. Vous pouvez fermer cette fenêtre.</p>` +
    `<p lang="en">Sign-in confirmed. You can close this window.</p>${script}</body></html>`;
  return new NextResponse(body, {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}
