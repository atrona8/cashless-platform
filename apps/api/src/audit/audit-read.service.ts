// Lecture du journal d'audit (`listAuditEvents`, mission 14h WP04 ; FR-007, NFR-001, ADR-327).
// `PLATFORM_ADMIN` lit par la transaction de la plateforme (rôle `cashless_platform`, politique existante
// `operator_id IS NULL`) ; `OPERATOR_ADMIN` par la transaction de SON prestataire (RLS). Aucune politique ni droit
// de base ajouté. Le filtre de périmètre est répété dans le SQL (deux barrières) ; aucun paramètre ne choisit le
// prestataire. Colonnes nommées : la chaîne d'intégrité et `operator_id` ne sont jamais lues.
//
// A RELIRE PAR UNE PERSONNE (OP-N289) : choix du rôle de lecture et filtres SQL.
import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { isPlatformPerson } from '../idempotency/platform-person';
import { requestPrincipal } from '../identity/principal';
import { PlatformAccess } from '../organization/platform/platform-access';
import {
  auditEventDto,
  encodeAuditCursor,
  type AuditEventDto,
  type AuditListQuery,
  type AuditRow,
} from './audit-read.dto';

const COLUMNS = `id::text AS audit_id, occurred_at,
  to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS occurred_exact,
  actor_id, actor_role, action, object_type, object_id, before, after, approver_id, origin,
  request_id::text AS request_id`;

export interface AuditEventPage {
  data: AuditEventDto[];
  has_more: boolean;
  next_cursor: string | null;
}

@Injectable()
export class AuditReadService {
  constructor(private readonly access: PlatformAccess) {}

  async list(req: Request, q: AuditListQuery): Promise<AuditEventPage> {
    const read = this.access.reader(req, ['OPERATOR_ADMIN']);
    const params: unknown[] = [];
    const add = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };
    const where: string[] = [];
    if (isPlatformPerson(req)) where.push('operator_id IS NULL');
    else where.push(`operator_id = ${add(requestPrincipal(req).operatorId)}::uuid`);
    if (q.from !== null) where.push(`occurred_at >= ${add(q.from)}::timestamptz`);
    if (q.to !== null) where.push(`occurred_at < ${add(q.to)}::timestamptz`);
    if (q.actorId !== null) where.push(`actor_id = ${add(q.actorId)}::uuid`);
    if (q.action !== null) where.push(`action = ${add(q.action)}`);
    if (q.objectType !== null) where.push(`object_type = ${add(q.objectType)}`);
    if (q.objectId !== null) where.push(`object_id = ${add(q.objectId)}`);
    if (q.cursor !== null) {
      const at = add(q.cursor[0]);
      const id = add(q.cursor[1]);
      where.push(`(occurred_at, id) < (${at}::timestamptz, ${id}::bigint)`);
    }
    const sql = `SELECT ${COLUMNS} FROM audit_log WHERE ${where.join(' AND ')}
      ORDER BY occurred_at DESC, id DESC LIMIT ${add(q.limit + 1)}`;
    const rows = await read(async (client) => (await client.query<AuditRow>(sql, params)).rows);
    const hasMore = rows.length > q.limit;
    const page = rows.slice(0, q.limit);
    const last = page[page.length - 1];
    return {
      data: page.map(auditEventDto),
      has_more: hasMore,
      next_cursor: hasMore && last ? encodeAuditCursor(last.occurred_exact, last.audit_id) : null,
    };
  }
}
