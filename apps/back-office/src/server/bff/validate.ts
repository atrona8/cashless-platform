// Sécurité : validation des paramètres du relais avant tout appel (traversée de chemin, injection d'en-tête,
// corps démesuré). Un paramètre invalide rend 400 sans appel à l'API. À faire relire par une personne.
import type { BffOperation } from './operations';

export const MAX_BODY_BYTES = 16 * 1024;
/** Plafond du corps JSON de la seule opération `importDeviceJournal` (décision du porteur, 09/12/2026). */
export const MAX_JOURNAL_IMPORT_BYTES = 256 * 1024;
export const MAX_CSV_BYTES = 1024 * 1024;
export const MAX_IDEMPOTENCY_KEY = 255;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Entier strict de chemin : chiffres seuls, sans signe, espace ni zéro de tête (0 excepté), 5 chiffres au plus. */
const STRICT_INT = /^(0|[1-9][0-9]{0,4})$/;
const KEY_CHARS = /^[\x21-\x7e]+$/; // ASCII visible : ni espace, ni retour chariot

export const isUuid = (value: string | null | undefined): value is string =>
  typeof value === 'string' && UUID.test(value);

export type Validated<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      detail: string;
      /** Refus rendu comme une opération inconnue (404). */ notFound?: true;
    };

/** Texte libre de chemin : ni `/`, `\\`, `?`, `#`, `%`, ni caractère de contrôle (C0, DEL, C1), ni `..`. */
const FORBIDDEN_TEXT = /[/\\?#%]/;
/** Caractères de contrôle : C0 (0 à 31), DEL (127) et C1 (128 à 159). */
const hasControl = (raw: string): boolean =>
  [...raw].some((c) => {
    const code = c.charCodeAt(0);
    return code <= 0x1f || (code >= 0x7f && code <= 0x9f);
  });
const isSafeText = (raw: string, maxLength: number): boolean =>
  raw.length >= 1 &&
  raw.length <= maxLength &&
  !/^\.+$/.test(raw) &&
  !raw.includes('..') &&
  !FORBIDDEN_TEXT.test(raw) &&
  !hasControl(raw);

export function validatePathValues(
  op: BffOperation,
  search: URLSearchParams,
): Validated<Record<string, string>> {
  const values: Record<string, string> = {};
  for (const name of op.pathParams) {
    const raw = search.get(name);
    const allowed = op.enumParams?.[name];
    const bounds = op.intParams?.[name];
    const text = op.textParams?.[name];
    if (text) {
      if (raw === null || !isSafeText(raw, text.maxLength)) {
        return { ok: false, detail: `Paramètre invalide : ${name}`, notFound: true };
      }
      values[name] = raw;
      continue;
    }
    const valid =
      raw !== null &&
      (bounds
        ? STRICT_INT.test(raw) && Number(raw) >= bounds.min && Number(raw) <= bounds.max
        : allowed
          ? allowed.includes(raw)
          : UUID.test(raw));
    if (!valid) return { ok: false, detail: `Paramètre invalide : ${name}` };
    values[name] = raw;
  }
  return { ok: true, value: values };
}

/** Seuls les noms admis passent ; les autres sont ignorés (jamais transmis). */
export function filterQuery(op: BffOperation, search: URLSearchParams): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of op.query) {
    const value = search.get(name);
    if (value !== null && value !== '') out[name] = value;
  }
  return out;
}

export function validateIdempotencyKey(raw: string | null): Validated<string> {
  if (
    raw === null ||
    raw.length === 0 ||
    raw.length > MAX_IDEMPOTENCY_KEY ||
    !KEY_CHARS.test(raw)
  ) {
    return { ok: false, detail: 'Idempotency-Key absente ou invalide' };
  }
  return { ok: true, value: raw };
}

/** Motif d'une lecture croisée : texte encodé en pourcentage (ASCII imprimable), 10 à 1 500 caractères encodés. */
const AUDIT_REASON_CHARS = /^[\x21-\x7e]+$/;
const MAX_AUDIT_REASON = 1500;
export function validateAuditReason(raw: string | null): Validated<string> {
  if (
    raw === null ||
    raw.length < 10 ||
    raw.length > MAX_AUDIT_REASON ||
    !AUDIT_REASON_CHARS.test(raw)
  ) {
    return { ok: false, detail: 'X-Audit-Reason absent ou invalide' };
  }
  return { ok: true, value: raw };
}

/**
 * Lecture en flux avec borne dure : arrêt dès `max` + 1 octet lu, `Content-Length` absent ou faux sans effet
 * (OP-N246, point 5, levé). `empty` : aucun octet lu.
 */
async function readBounded(
  request: Request,
  max: number,
): Promise<Validated<Buffer> | { ok: false; detail: string; empty: true }> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > max) return { ok: false, detail: 'Corps trop volumineux' };
  if (request.body === null) return { ok: false, detail: 'Corps absent', empty: true };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > max) {
        void reader.cancel().catch(() => undefined);
        return { ok: false, detail: 'Corps trop volumineux' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, detail: 'Corps illisible' };
  }
  if (total === 0) return { ok: false, detail: 'Corps absent', empty: true };
  return { ok: true, value: Buffer.concat(chunks) };
}

export async function readJsonBody(
  request: Request,
  max: number = MAX_BODY_BYTES,
): Promise<Validated<unknown>> {
  const read = await readBounded(request, max);
  if (!read.ok) return { ok: false, detail: 'empty' in read ? 'Corps JSON invalide' : read.detail };
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(read.value);
  } catch {
    return { ok: false, detail: 'Corps illisible' };
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, detail: 'Le corps doit être un objet JSON' };
    }
    return { ok: true, value: parsed };
  } catch {
    return { ok: false, detail: 'Corps JSON invalide' };
  }
}

/**
 * Corps CSV : `content-type: text/csv` exigé, lecture en flux avec borne dure (arrêt dès 1 Mio + 1 octet,
 * `Content-Length` absent ou faux sans effet), UTF-8 strict. Rend le texte tel quel.
 */
export async function readCsvBody(request: Request): Promise<Validated<string>> {
  const type = (request.headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase();
  if (type !== 'text/csv') return { ok: false, detail: 'Le corps doit être text/csv' };
  const read = await readBounded(request, MAX_CSV_BYTES);
  if (!read.ok) return { ok: false, detail: read.detail };
  try {
    return { ok: true, value: new TextDecoder('utf-8', { fatal: true }).decode(read.value) };
  } catch {
    return { ok: false, detail: 'Corps illisible' };
  }
}
