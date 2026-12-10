// Lecture croisée du journal d'audit d'un prestataire par la plateforme (`listOperatorAuditEvents`, mission 14m WP09 ;
// COM-06, FR-015, ADR-337). La lecture passe par la transaction CLOISONNÉE du prestataire visé (RLS inchangée, aucun
// droit ni politique ajouté) et inscrit, dans la MÊME transaction, la ligne `AUDIT_READ_BY_PLATFORM` dans la chaîne du
// prestataire : une trace par page lue, y compris une page vide ; si la trace échoue, la lecture échoue.
// Le motif (10 à 500 caractères après décodage) n'est consigné que dans cette ligne ; il n'est ni journalisé ni
// rendu. Limite consignée (research R5) : la trace est écrite par l'API, pas imposée par une fonction de base.
//
// A RELIRE PAR UNE PERSONNE : lecture croisée, trace dans la même transaction, motif.
import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { ProblemException } from '../errors/problem';
import { TenantAccess } from '../organization/tenant/tenant-access';
import {
  auditEventDto,
  encodeAuditCursor,
  invalid,
  type AuditListQuery,
  type AuditRow,
} from './audit-read.dto';
import type { AuditEventPage } from './audit-read.service';
import { AuditService } from './audit.service';

const COLUMNS = `id::text AS audit_id, occurred_at,
  to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS occurred_exact,
  actor_id, actor_role, action, object_type, object_id, before, after, approver_id, origin,
  request_id::text AS request_id`;

export const AUDIT_REASON_MIN = 10;
export const AUDIT_REASON_MAX = 500;
/** Taille de l'en-tête encodé (même borne que le relais du back-office). */
const AUDIT_REASON_MAX_ENCODED = 1500;
const hasControl = (text: string): boolean =>
  [...text].some((char) => char.charCodeAt(0) < 0x20 || char.charCodeAt(0) === 0x7f);

/**
 * Motif de l'en-tête `X-Audit-Reason` : texte encodé en pourcentage (UTF-8), 10 à 500 caractères décodés.
 * Le message d'erreur ne reprend jamais le motif.
 */
export function parseAuditReason(raw: string | string[] | undefined): string {
  if (typeof raw !== 'string')
    throw invalid('X-Audit-Reason : motif obligatoire, en un seul exemplaire.');
  if (raw.length > AUDIT_REASON_MAX_ENCODED) throw invalid('X-Audit-Reason : motif trop long.');
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    throw invalid('X-Audit-Reason : motif mal encodé (pourcentage, UTF-8).');
  }
  const trimmed = decoded.trim();
  const length = [...trimmed].length;
  if (length < AUDIT_REASON_MIN || length > AUDIT_REASON_MAX || hasControl(trimmed))
    throw invalid(
      `X-Audit-Reason : motif de ${AUDIT_REASON_MIN} à ${AUDIT_REASON_MAX} caractères, sans caractère de contrôle.`,
    );
  return trimmed;
}

@Injectable()
export class OperatorAuditReadService {
  constructor(
    private readonly access: TenantAccess,
    private readonly audit: AuditService,
  ) {}

  async list(
    req: Request,
    q: AuditListQuery,
    rawReason: string | string[] | undefined,
  ): Promise<AuditEventPage> {
    // Rôle d'abord (403), puis motif (422 sans aucune trace), puis lecture et trace dans une transaction.
    const actor = this.access.actor(req, ['PLATFORM_ADMIN']);
    const reason = parseAuditReason(rawReason);
    return this.access.read(actor, async (client) => {
      const known = await client.query(
        `SELECT 1 FROM party WHERE id = $1::uuid AND kind = 'OPERATOR'`,
        [actor.operatorId],
      );
      if (known.rowCount === 0) throw new ProblemException('NOT_FOUND');

      const params: unknown[] = [];
      const add = (value: unknown): string => {
        params.push(value);
        return `$${params.length}`;
      };
      // Deux barrières : la RLS du prestataire et ce filtre explicite.
      const where: string[] = [`operator_id = ${add(actor.operatorId)}::uuid`];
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
      const rows = (await client.query<AuditRow>(sql, params)).rows;
      const hasMore = rows.length > q.limit;
      const page = rows.slice(0, q.limit);
      const last = page[page.length - 1];

      // La trace part dans la transaction de la lecture : sans elle, rien n'est rendu.
      await this.audit.record(client, {
        ...actor.audit,
        operatorId: actor.operatorId,
        action: 'AUDIT_READ_BY_PLATFORM',
        objectType: 'operator',
        objectId: actor.operatorId,
        after: {
          reason,
          filters: {
            from: q.from,
            to: q.to,
            actor_id: q.actorId,
            action: q.action,
            object_type: q.objectType,
            object_id: q.objectId,
            paged: q.cursor !== null,
          },
          page_size: q.limit,
        },
      });
      return {
        data: page.map(auditEventDto),
        has_more: hasMore,
        next_cursor: hasMore && last ? encodeAuditCursor(last.occurred_exact, last.audit_id) : null,
      };
    });
  }
}
