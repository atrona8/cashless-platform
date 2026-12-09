// Vendeurs bloqués d'un événement (mission 14h, WP03 ; `listEventBlockedVendors`, FR-005, NFR-001).
// Lecture seule. Portée (la plus étroite) :
//  - `OPERATOR_ADMIN` d'attribution OPERATOR sur CE prestataire : tout événement du prestataire ;
//  - `SUPERVISOR` : seulement un événement de son rattachement `EVENT` (jamais une portée englobante) ;
//  - sinon ou événement inconnu / d'un autre prestataire : `404` neutre.
// Lecture : la vue `vendor_public` SEULEMENT (ni `pin_hash`, ni `failed_attempts`, ni `locked_at`). L'heure
// du blocage est celle de la dernière ligne d'audit `VENDOR_LOCKED` (écrite par le processus `vendor-pin` avec
// `object_type = 'vendor'` et `object_id` = identifiant du vendeur) ; absente : `null`.
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../db/tenant-tx';
import { invalid, notFound, unprocessable } from '../organization/platform/platform.dto';
import { scopesHeld, type TenantActor } from '../organization/tenant/tenant-access';

export interface BlockedVendorRow {
  id: string;
  display_name: string;
  merchant_id: string;
  merchant_name: string;
  locked_since: Date | null;
}

export interface BlockedVendorDto {
  vendor_id: string;
  display_name: string;
  merchant_id: string;
  merchant_name: string;
  locked_since: string | null;
}

export interface BlockedVendorPageRequest {
  limit: number;
  after: { name: string; id: string } | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `limit` (1 à 200, défaut 50 : 400 sinon) et curseur opaque `base64url(JSON)` (422 s'il est mal formé). */
export function parseBlockedVendorPage(
  cursor: string | undefined,
  rawLimit: string | undefined,
): BlockedVendorPageRequest {
  let limit = 50;
  if (rawLimit !== undefined && rawLimit !== '') {
    limit = Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 200)
      throw invalid('limit : entier de 1 à 200 attendu.');
  }
  if (cursor === undefined || cursor === '') return { limit, after: null };
  try {
    const value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
      n?: unknown;
      i?: unknown;
    };
    if (typeof value.n === 'string' && typeof value.i === 'string' && UUID.test(value.i))
      return { limit, after: { name: value.n, id: value.i } };
  } catch {
    // illisible : refusé ci-dessous
  }
  throw unprocessable('cursor : curseur invalide.');
}

const encodeCursor = (row: BlockedVendorRow): string =>
  Buffer.from(JSON.stringify({ n: row.display_name, i: row.id })).toString('base64url');

/** Liste blanche des champs rendus. */
export const blockedVendorDto = (row: BlockedVendorRow): BlockedVendorDto => ({
  vendor_id: row.id,
  display_name: row.display_name,
  merchant_id: row.merchant_id,
  merchant_name: row.merchant_name,
  locked_since: row.locked_since ? row.locked_since.toISOString() : null,
});

/** Événement dans la portée de la personne (`OPERATOR_ADMIN` du prestataire, ou `SUPERVISOR` de l'événement). */
export function eventInBlockedVendorScope(
  actor: Pick<TenantActor, 'principal' | 'operatorId'>,
  eventId: string,
): boolean {
  const operatorWide = actor.principal.assignments.some(
    (a) =>
      a.role === 'OPERATOR_ADMIN' && a.scopeType === 'OPERATOR' && a.scopeId === actor.operatorId,
  );
  return operatorWide || scopesHeld(actor.principal, 'SUPERVISOR', 'EVENT').includes(eventId);
}

@Injectable()
export class BlockedVendorsService {
  async list(
    client: TxClient,
    actor: TenantActor,
    eventId: string,
    page: BlockedVendorPageRequest,
  ): Promise<{
    data: BlockedVendorDto[];
    has_more: boolean;
    next_cursor: string | null;
  }> {
    if (!eventInBlockedVendorScope(actor, eventId)) throw notFound();
    const event = await client.query('SELECT 1 FROM event WHERE id = $1 AND operator_id = $2', [
      eventId,
      actor.operatorId,
    ]);
    if (event.rows.length === 0) throw notFound();
    const { rows } = await client.query<BlockedVendorRow>(
      `SELECT v.id, v.display_name, v.merchant_id, p.legal_name AS merchant_name,
              (SELECT max(a.occurred_at) FROM audit_log a
                WHERE a.operator_id = $1 AND a.action = 'VENDOR_LOCKED'
                  AND a.object_type = 'vendor' AND a.object_id = v.id::text) AS locked_since
         FROM vendor_public v
         JOIN party p ON p.id = v.merchant_id AND p.operator_id = $1
        WHERE v.operator_id = $1 AND v.locked
          AND EXISTS (SELECT 1 FROM merchant_participation mp
                       WHERE mp.event_id = $2 AND mp.merchant_id = v.merchant_id
                         AND mp.operator_id = $1)
          AND ($3::text IS NULL OR (v.display_name, v.id) > ($3::text, $4::uuid))
        ORDER BY v.display_name, v.id
        LIMIT $5`,
      [actor.operatorId, eventId, page.after?.name ?? null, page.after?.id ?? null, page.limit + 1],
    );
    const hasMore = rows.length > page.limit;
    const shown = rows.slice(0, page.limit);
    const last = shown[shown.length - 1];
    return {
      data: shown.map(blockedVendorDto),
      has_more: hasMore,
      next_cursor: hasMore && last ? encodeCursor(last) : null,
    };
  }
}
