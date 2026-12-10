// Sécurité : seul endroit où le jeton d'accès part vers l'API ; redirections jamais suivies, délai de 15 s,
// seuls les paramètres admis sont transmis. À faire relire par une personne.
import { getBoConfig } from './config';
import { isUuid } from './bff/validate';
import type { BffOperation } from './bff/operations';
import { logBffStreamTimeout } from './bff/log';
import type { ApiLocale } from '@/lib/i18n/locales';

export const API_TIMEOUT_MS = 15_000; // jusqu'aux en-têtes ; total pour les opérations JSON
export const CSV_BODY_TIMEOUT_MS = 120_000; // lecture du corps des opérations csv

export class ApiUnavailableError extends Error {
  constructor() {
    super('API injoignable ou trop lente');
    this.name = 'ApiUnavailableError';
  }
}

export interface CallApiArgs {
  pathValues: Record<string, string>;
  query: Record<string, string>;
  body?: unknown;
  token: string;
  locale: ApiLocale;
  idempotencyKey?: string;
  /** Motif de la lecture croisée (`X-Audit-Reason`), transmis seulement si l'opération le porte (`auditReason`). */
  auditReason?: string;
  requestId: string;
}

export async function callApi(op: BffOperation, args: CallApiArgs): Promise<Response> {
  const path = op.path.replace(/\{(\w+)\}/g, (_m, name: string) =>
    encodeURIComponent(args.pathValues[name] ?? ''),
  );
  const search = new URLSearchParams();
  for (const name of op.query) {
    const value = args.query[name];
    if (value !== undefined) search.set(name, value);
  }
  const qs = search.toString();
  const url = `${getBoConfig().apiBaseUrl}${path}${qs ? `?${qs}` : ''}`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${args.token}`,
    Accept: 'application/json, application/problem+json, text/csv',
    'Accept-Language': args.locale,
    'X-Request-Id': isUuid(args.requestId) ? args.requestId : crypto.randomUUID(),
  };
  if (op.idempotent && args.idempotencyKey) headers['Idempotency-Key'] = args.idempotencyKey;
  if (op.auditReason && args.auditReason) headers['X-Audit-Reason'] = args.auditReason;
  const hasBody = op.method === 'POST' && args.body !== undefined;
  const isCsvBody = hasBody && op.body === 'csv' && typeof args.body === 'string';
  if (hasBody) headers['Content-Type'] = isCsvBody ? 'text/csv; charset=utf-8' : 'application/json';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  timer.unref?.();
  try {
    const res = await fetch(url, {
      method: op.upstream ?? op.method, // PATCH/PUT du contrat ; le navigateur n'envoie que POST
      headers,
      body: hasBody ? (isCsvBody ? (args.body as string) : JSON.stringify(args.body)) : undefined,
      redirect: 'manual',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (op.csv && res.body) {
      // En-têtes reçus : le délai de 15 s est levé ; le corps CSV a le sien, au-delà le flux est interrompu.
      clearTimeout(timer);
      return new Response(guardBody(res.body, headers['X-Request-Id'] as string, controller), {
        status: res.status,
        headers: res.headers,
      });
    }
    return res;
  } catch {
    clearTimeout(timer);
    throw new ApiUnavailableError();
  }
}

// Relaie le flux ; une lecture qui dépasse CSV_BODY_TIMEOUT_MS est interrompue (erreur de flux, jamais un CSV
// tronqué présenté comme complet) et journalisée.
function guardBody(
  source: ReadableStream<Uint8Array>,
  requestId: string,
  controller: AbortController,
): ReadableStream<Uint8Array> {
  const reader = source.getReader();
  let finished = false;
  const timer = setTimeout(() => {
    if (finished) return;
    finished = true;
    logBffStreamTimeout(requestId);
    controller.abort();
    void reader.cancel().catch(() => undefined);
  }, CSV_BODY_TIMEOUT_MS);
  timer.unref?.();
  const end = () => {
    finished = true;
    clearTimeout(timer);
  };
  return new ReadableStream<Uint8Array>({
    async pull(out) {
      if (finished) return out.error(new Error('Délai de lecture dépassé'));
      try {
        const { done, value } = await reader.read();
        if (done) {
          end();
          out.close();
        } else out.enqueue(value);
      } catch (err) {
        end();
        out.error(err);
      }
    },
    cancel(reason) {
      end();
      return reader.cancel(reason);
    },
  });
}
