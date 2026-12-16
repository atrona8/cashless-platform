// Client du relais `/api/bff` (navigateur). Aucun jeton ici : le cookie de session suit tout seul.
import axios, { AxiosError, type AxiosResponse } from 'axios';
import type { BffOperationId } from './types';
import { LOCALE_PREFIX_STRICT, type ApiLocale } from '@/lib/i18n/locales';

/** Une borne franchie par un réglage (`violations` de `Problem`, `422 VALIDATION_FAILED`). */
export interface ConfigViolation {
  field: string;
  rule: string;
  requested?: unknown;
  limit?: unknown;
  source: string;
}

export class ApiFailure extends Error {
  status: number;
  code: string;
  reason?: string;
  detail?: string;
  fieldErrors: Array<{ pointer: string; message: string }>;
  violations: ConfigViolation[];
  retryAfterSeconds?: number;

  constructor(init: {
    status: number;
    code: string;
    reason?: string;
    detail?: string;
    fieldErrors?: Array<{ pointer: string; message: string }>;
    violations?: ConfigViolation[];
    retryAfterSeconds?: number;
  }) {
    super(init.detail ?? init.code);
    this.name = 'ApiFailure';
    this.status = init.status;
    this.code = init.code;
    this.reason = init.reason;
    this.detail = init.detail;
    this.fieldErrors = init.fieldErrors ?? [];
    this.violations = init.violations ?? [];
    this.retryAfterSeconds = init.retryAfterSeconds;
  }
}

type Params = Record<string, string | number | undefined>;

/** Instance axios du relais, exportée pour les tests (adaptateur simulé). */
export const bffHttp = axios.create({
  baseURL: '/api/bff',
  withCredentials: true,
  headers: { 'X-Requested-With': 'bo' },
  // Les statuts non 2xx sont traduits en ApiFailure plus bas.
});

/** Redirection du navigateur, isolée pour pouvoir être observée par les tests. */
export const navigation = {
  assign(url: string): void {
    window.location.assign(url);
  },
};

// Un seul renvoi vers la connexion par onglet : plusieurs appels en parallèle qui reçoivent 401 ouvriraient sinon
// chacun une connexion en cours côté serveur (20 au plus par adresse, 10 min : un onglet bloquait les autres
// navigateurs de la machine). Page restaurée du cache (retour arrière depuis Keycloak) : le renvoi redevient possible.
let loginRedirectStarted = false;
if (typeof window !== 'undefined') {
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) loginRedirectStarted = false;
  });
}

/** Renvoie vers l'écran « Session expirée » (UX-070), qui ramène ensuite à la page courante ; sans effet si un renvoi est déjà parti. */
export function redirectToLogin(locale: string): void {
  if (loginRedirectStarted) return;
  loginRedirectStarted = true;
  const { pathname, search } = window.location;
  navigation.assign(`/${locale}/session-expired?returnTo=${encodeURIComponent(pathname + search)}`);
}

/** Tests seulement : un nouveau renvoi redevient possible. */
export function resetLoginRedirectForTests(): void {
  loginRedirectStarted = false;
}

function currentLocale(): ApiLocale {
  const m = LOCALE_PREFIX_STRICT.exec(window.location.pathname);
  return m?.[1] === 'en' ? 'en' : 'fr';
}

function clean(params: Params | undefined): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined) out[k] = v;
  return out;
}

function toFailure(err: unknown): ApiFailure {
  if (err instanceof ApiFailure) return err;
  const res = err instanceof AxiosError ? err.response : undefined;
  if (!res) return new ApiFailure({ status: 0, code: 'NETWORK_ERROR' });
  const body: unknown = res.data;
  const b = body !== null && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const errors = Array.isArray(b.errors) ? b.errors : [];
  const retryAfter = Number.parseInt(String(res.headers?.['retry-after'] ?? ''), 10);
  return new ApiFailure({
    status: res.status,
    code: typeof b.code === 'string' ? b.code : 'UNKNOWN',
    reason: typeof b.reason === 'string' ? b.reason : undefined,
    detail: typeof b.detail === 'string' ? b.detail : undefined,
    fieldErrors: errors.flatMap((e: unknown) => {
      const o = e as { pointer?: unknown; message?: unknown } | null;
      return typeof o?.pointer === 'string' && typeof o.message === 'string'
        ? [{ pointer: o.pointer, message: o.message }]
        : [];
    }),
    violations: (Array.isArray(b.violations) ? b.violations : []).flatMap((v: unknown) => {
      const o = v as Record<string, unknown> | null;
      return typeof o?.field === 'string' && typeof o.rule === 'string'
        ? [
            {
              field: o.field,
              rule: o.rule,
              requested: o.requested,
              limit: o.limit,
              source: typeof o.source === 'string' ? o.source : '',
            },
          ]
        : [];
    }),
    retryAfterSeconds: Number.isFinite(retryAfter) ? retryAfter : undefined,
  });
}

async function run<T>(request: Promise<AxiosResponse<T>>): Promise<T> {
  try {
    return (await request).data;
  } catch (err) {
    const failure = toFailure(err);
    if (failure.status === 401 && failure.code === 'SESSION_EXPIRED') {
      redirectToLogin(currentLocale());
      // L'écran ne montre pas d'erreur : la navigation emporte la page.
      return new Promise<T>(() => undefined);
    }
    throw failure;
  }
}

function headers(extra?: Record<string, string>): Record<string, string> {
  return { 'Accept-Language': currentLocale(), ...extra };
}

/** `opts.headers` : en-têtes propres à l'opération (ex. `X-Audit-Reason`, relayé par le serveur pour elle seule). */
export function bffGet<T>(
  op: BffOperationId,
  params?: Params,
  opts?: { headers?: Record<string, string> },
): Promise<T> {
  return run<T>(
    bffHttp.get<T>(`/${op}`, { params: clean(params), headers: headers(opts?.headers) }),
  );
}

export function bffPost<T>(
  op: BffOperationId,
  params: Record<string, string>,
  body: unknown,
  opts?: { idempotencyKey?: string; csv?: string },
): Promise<T> {
  const extra: Record<string, string> = {};
  if (opts?.idempotencyKey) extra['Idempotency-Key'] = opts.idempotencyKey;
  // Corps texte (relevé bancaire) : envoyé tel quel en text/csv, `body` est alors ignoré.
  if (opts?.csv !== undefined) extra['Content-Type'] = 'text/csv';
  // Hors connexion (UX-011) : l'écriture n'est ni envoyée ni mise en attente.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return Promise.reject(new ApiFailure({ status: 0, code: 'NETWORK_ERROR' }));
  }
  return run<T>(
    bffHttp.post<T>(`/${op}`, opts?.csv ?? body, {
      params: clean(params),
      headers: headers(extra),
    }),
  );
}

/** Lien direct (GET) vers un export : le cookie suit, aucun jeton dans l'adresse. */
export function bffDownloadHref(op: BffOperationId, params: Record<string, string>): string {
  const qs = new URLSearchParams(params).toString();
  return `/api/bff/${op}${qs ? `?${qs}` : ''}`;
}
