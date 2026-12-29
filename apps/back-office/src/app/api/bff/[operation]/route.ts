// Sécurité : relais fermé vers l'API (172 opérations, dont 17 de la 14m), jeton ajouté côté serveur seulement, POST protégés par
// Origin + X-Requested-With, écritures sous garde d'authentification récente, en-têtes de réponse en liste blanche. À faire relire par une personne.
import { NextRequest } from 'next/server';
import { getBoConfig } from '@/server/config';
import { getAccessToken } from '@/server/auth/access-token';
import { SESSION_COOKIE, clearedCookieOptions } from '@/server/session/cookie';
import { getSessionStore } from '@/server/session/store';
import { findOperation, type BffOperation } from '@/server/bff/operations';
import {
  filterQuery,
  isUuid,
  readCsvBody,
  readJsonBody,
  validateAuditReason,
  validateIdempotencyKey,
  validatePathValues,
} from '@/server/bff/validate';
import { checkWrite } from '@/server/bff/write-guard';
import { logBff } from '@/server/bff/log';
import { ApiUnavailableError, callApi } from '@/server/api-client';
import { SERVER_STRINGS, serverLocale, type RelayStatus } from '@/i18n/server-strings';
import { localeFromAcceptLanguage, toApiLocale } from '@/lib/i18n/locales';

export const dynamic = 'force-dynamic';

const RELAYED_HEADERS = [
  'content-type',
  'retry-after',
  'content-disposition',
  'x-request-id',
  'x-unmapped-count',
] as const;

const IMAGE_TYPES: ReadonlySet<string> = new Set(['image/jpeg', 'image/png']);
/** Plafond d'une photo relayée (celui que l'API accepte). */
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** Corps lu en entier avant tout envoi ; `null` au-delà du plafond (la longueur annoncée ne fait pas foi). */
async function readImage(upstream: Response): Promise<Uint8Array<ArrayBuffer> | null> {
  const reader = upstream.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return new Uint8Array(Buffer.concat(chunks));
    size += value.byteLength;
    if (size > MAX_IMAGE_BYTES) {
      void reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
}

type Ctx = { params: Promise<{ operation: string }> };

const CODES: Record<number, string> = {
  400: 'VALIDATION_FAILED',
  401: 'SESSION_EXPIRED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  502: 'SERVICE_UNAVAILABLE',
};

function problem(
  status: number,
  requestId: string,
  request: NextRequest,
  extra?: HeadersInit,
  override?: { code: 'REAUTH_REQUIRED' },
): Response {
  const strings = SERVER_STRINGS[serverLocale(null, request.headers.get('accept-language'))];
  const headers = new Headers(extra);
  headers.set('content-type', 'application/problem+json');
  headers.set('cache-control', 'no-store');
  return new Response(
    JSON.stringify({
      type: 'about:blank',
      title: override ? strings.reauthRequiredTitle : strings.relayTitles[status as RelayStatus],
      status,
      code: override?.code ?? CODES[status],
      request_id: requestId,
    }),
    { status, headers },
  );
}

async function handle(request: NextRequest, ctx: Ctx, method: 'GET' | 'POST'): Promise<Response> {
  const started = Date.now();
  const incoming = request.headers.get('x-request-id');
  const requestId = isUuid(incoming) ? incoming : crypto.randomUUID();
  const { operation } = await ctx.params;
  let sub: string | undefined;
  const finish = (res: Response): Response => {
    logBff({
      operationId: findOperation(operation) ? operation : '(inconnue)',
      status: res.status,
      durationMs: Date.now() - started,
      requestId,
      sub,
    });
    return res;
  };

  try {
    // 1. liste fermée : ni session ni API pour une opération inconnue ou une mauvaise méthode
    const op: BffOperation | undefined = findOperation(operation);
    if (!op || op.method !== method) return finish(problem(404, requestId, request));

    // 2. écritures : même origine et en-tête personnalisé (pas de repli sur Referer)
    if (method === 'POST') {
      const origin = request.headers.get('origin');
      const expected = new URL(getBoConfig().publicUrl).origin;
      if (origin !== expected || request.headers.get('x-requested-with') !== 'bo') {
        return finish(problem(403, requestId, request));
      }
    }

    // Image : demandée par le code de l'application seulement (aucun lien, aucune balise, aucun autre site).
    if (op.image && request.headers.get('x-requested-with') !== 'bo') {
      return finish(problem(403, requestId, request));
    }

    // 3. paramètres de chemin (avant la session : rien n'est lu du corps, rien n'est envoyé)
    const search = request.nextUrl.searchParams;
    const path = validatePathValues(op, search);
    if (!path.ok) return finish(problem(path.notFound ? 404 : 400, requestId, request));

    // 4. session ; pour une écriture, l'authentification doit être récente AVANT la clé, le corps et l'appel
    const sid = request.cookies.get(SESSION_COOKIE)?.value;
    const access = await getAccessToken(sid);
    if (!access.ok) return finish(expired(requestId, request));
    const session = await getSessionStore().get(access.sessionId);
    sub = session?.subject;
    if (op.write) {
      if (!session) return finish(expired(requestId, request));
      if (!checkWrite(session, Date.now()).ok) {
        return finish(problem(401, requestId, request, undefined, { code: 'REAUTH_REQUIRED' }));
      }
    }

    // 5. clé d'idempotence puis corps (JSON ≤ 16 Kio, CSV ≤ 1 Mio) : jamais lus avant la garde
    let idempotencyKey: string | undefined;
    if (op.idempotent) {
      const key = validateIdempotencyKey(request.headers.get('idempotency-key'));
      if (!key.ok) return finish(problem(400, requestId, request));
      idempotencyKey = key.value;
    }
    // Motif d'une lecture croisée : obligatoire pour l'opération qui le porte, ignoré pour toutes les autres.
    let auditReason: string | undefined;
    if (op.auditReason) {
      const reason = validateAuditReason(request.headers.get('x-audit-reason'));
      if (!reason.ok) return finish(problem(400, requestId, request));
      auditReason = reason.value;
    }
    let body: unknown;
    if (method === 'POST' && op.body !== 'none') {
      const parsed =
        op.body === 'csv'
          ? await readCsvBody(request)
          : await readJsonBody(request, op.maxBodyBytes);
      if (!parsed.ok) return finish(problem(400, requestId, request));
      body = parsed.value;
    }

    // 6. appel
    const locale = toApiLocale(localeFromAcceptLanguage(request.headers.get('accept-language')));
    let upstream: Response;
    try {
      upstream = await callApi(op, {
        pathValues: path.value,
        query: filterQuery(op, search),
        body,
        token: access.token,
        locale,
        idempotencyKey,
        auditReason,
        requestId,
      });
    } catch (err) {
      if (err instanceof ApiUnavailableError) return finish(problem(502, requestId, request));
      throw err;
    }

    if (upstream.status === 401) {
      // `REAUTH_REQUIRED` de l'API (garde de `auth_time` côté API, 14f WP05) : ce n'est pas une session morte. La
      // session reste, la réponse est celle de la garde du relais, et `useWrite` rouvre la réauthentification.
      // Lecture déclarée `recentAuthRead` (ADR-434) : même traitement.
      if ((op.write || op.recentAuthRead) && (await isUpstreamReauth(upstream))) {
        return finish(problem(401, requestId, request, undefined, { code: 'REAUTH_REQUIRED' }));
      }
      void upstream.body?.cancel();
      await getSessionStore().delete(access.sessionId);
      return finish(expired(requestId, request));
    }
    // une redirection de l'API n'est jamais suivie ni relayée
    if (upstream.status >= 300 && upstream.status < 400) {
      void upstream.body?.cancel();
      return finish(problem(502, requestId, request));
    }

    const headers = new Headers();
    for (const name of RELAYED_HEADERS) {
      const value = upstream.headers.get(name);
      if (value !== null) headers.set(name, value);
    }
    headers.set('cache-control', 'no-store');
    let relayed: BodyInit | null = upstream.body;
    if (op.image && upstream.ok) {
      if (!IMAGE_TYPES.has(upstream.headers.get('content-type') ?? '')) {
        void upstream.body?.cancel();
        return finish(problem(502, requestId, request));
      }
      const image = await readImage(upstream);
      if (!image) return finish(problem(502, requestId, request));
      relayed = image;
      headers.set('x-content-type-options', 'nosniff');
      headers.set('content-security-policy', "default-src 'none'; sandbox");
    }
    return finish(new Response(relayed, { status: upstream.status, headers }));
  } catch {
    return finish(problem(502, requestId, request));
  }
}

/** Vrai si la réponse 401 de l'API est un problème `REAUTH_REQUIRED` (corps lu sur une copie, jamais relayé). */
async function isUpstreamReauth(upstream: Response): Promise<boolean> {
  try {
    const body = (await upstream.clone().json()) as { code?: unknown } | null;
    return body?.code === 'REAUTH_REQUIRED';
  } catch {
    return false;
  }
}

function expired(requestId: string, request: NextRequest): Response {
  const res = problem(401, requestId, request);
  const o = clearedCookieOptions();
  res.headers.append(
    'set-cookie',
    `${SESSION_COOKIE}=; Max-Age=0; Path=${o.path}; HttpOnly; Secure; SameSite=Lax`,
  );
  return res;
}

export const GET = (request: NextRequest, ctx: Ctx) => handle(request, ctx, 'GET');
export const POST = (request: NextRequest, ctx: Ctx) => handle(request, ctx, 'POST');
