// Entrées et sorties de `GET /audit-events` (`listAuditEvents`, mission 14h WP04 ; contrat `AuditEvent`,
// `AuditEventPage`). Seuls les champs du schéma sortent : jamais la chaîne d'intégrité (`chain_key`, `seq`,
// `prev_hash`, `row_hash`) ni `operator_id`. Les filtres sont validés ici et appliqués dans le SQL.
import { ProblemException } from '../errors/problem';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RFC3339 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const BIGINT = /^\d{1,18}$/;

export const invalid = (detail: string): ProblemException =>
  new ProblemException('VALIDATION_FAILED', { status: 422, detail });

export interface AuditListQuery {
  from: string | null;
  to: string | null;
  actorId: string | null;
  action: string | null;
  objectType: string | null;
  objectId: string | null;
  /** Position (instant exact en texte, identifiant) de la dernière ligne rendue. */
  cursor: [string, string] | null;
  limit: number;
}

function single(name: string, raw: unknown): string | null {
  if (raw === undefined) return null;
  if (typeof raw !== 'string' || raw === '') throw invalid(`${name} : valeur unique attendue.`);
  return raw;
}

function text(name: string, raw: unknown, max: number): string | null {
  const value = single(name, raw);
  if (value !== null && [...value].length > max)
    throw invalid(`${name} : ${max} caractères au plus.`);
  return value;
}

function instant(name: string, raw: unknown): string | null {
  const value = single(name, raw);
  if (value === null) return null;
  const ms = Date.parse(value);
  if (!RFC3339.test(value) || Number.isNaN(ms))
    throw invalid(`${name} : date-heure (RFC 3339) attendue.`);
  return new Date(ms).toISOString();
}

const EXACT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;

export function encodeAuditCursor(occurredAtExact: string, id: string): string {
  return Buffer.from(JSON.stringify([occurredAtExact, id])).toString('base64url');
}

function decodeAuditCursor(raw: string | null): [string, string] | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (
      Array.isArray(value) &&
      value.length === 2 &&
      typeof value[0] === 'string' &&
      typeof value[1] === 'string' &&
      EXACT.test(value[0]) &&
      BIGINT.test(value[1])
    )
      return [value[0], value[1]];
  } catch {
    // curseur illisible : refusé ci-dessous
  }
  throw invalid('cursor : curseur invalide.');
}

export function parseAuditQuery(query: Record<string, unknown>): AuditListQuery {
  const actorId = single('actor_id', query.actor_id);
  if (actorId !== null && !UUID.test(actorId)) throw invalid('actor_id : UUID attendu.');
  const limitRaw = single('limit', query.limit);
  let limit = 50;
  if (limitRaw !== null) {
    limit = /^\d{1,3}$/.test(limitRaw) ? Number(limitRaw) : Number.NaN;
    if (!Number.isInteger(limit) || limit < 1 || limit > 200)
      throw invalid('limit : entier de 1 à 200 attendu.');
  }
  return {
    from: instant('from', query.from),
    to: instant('to', query.to),
    actorId,
    action: text('action', query.action, 64),
    objectType: text('object_type', query.object_type, 64),
    objectId: text('object_id', query.object_id, 128),
    cursor: decodeAuditCursor(single('cursor', query.cursor)),
    limit,
  };
}

/** Ligne lue : colonnes nommées, `occurred_exact` sert au curseur et ne sort pas. */
export interface AuditRow {
  audit_id: string;
  occurred_at: Date;
  occurred_exact: string;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  object_type: string | null;
  object_id: string | null;
  before: unknown;
  after: unknown;
  approver_id: string | null;
  origin: string | null;
  request_id: string | null;
}

export interface AuditEventDto {
  audit_id: string;
  occurred_at: string;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  object_type: string | null;
  object_id: string | null;
  before: unknown;
  after: unknown;
  approver_id: string | null;
  origin: string | null;
  request_id: string | null;
}

export function auditEventDto(row: AuditRow): AuditEventDto {
  return {
    audit_id: row.audit_id,
    occurred_at: row.occurred_at.toISOString(),
    actor_id: row.actor_id,
    actor_role: row.actor_role,
    action: row.action,
    object_type: row.object_type,
    object_id: row.object_id,
    before: row.before ?? null,
    after: row.after ?? null,
    approver_id: row.approver_id,
    origin: row.origin,
    request_id: row.request_id,
  };
}
