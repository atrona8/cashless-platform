// Liste des identifications de festivaliers du back-office (mission 14k, WP04 ; `listKycVerifications`, ADR-330).
// Lecture seule, sous la RLS du prestataire, requêtes paramétrées, aucune fonction de base nouvelle.
// Portée (la plus étroite) :
//  - `OPERATOR_ADMIN` d'attribution OPERATOR sur CE prestataire : toutes ses identifications (`event_id` facultatif) ;
//  - `ORGANIZER_ADMIN` d'un organisateur : `event_id` OBLIGATOIRE (422 sinon), événement de CET organisateur
//    (404 sinon), identifications dont le portefeuille est de cet événement ;
//  - tout autre cas : 404 neutre (les autres rôles sont refusés en 403 par la route).
// Le numéro de la pièce n'est jamais rendu en entier : `id_last4` (4 derniers caractères) seulement. Aucun motif de
// révocation n'est rendu hors du schéma `KycVerification` (il en fait partie) ; aucune autre colonne n'est lue.
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../db/tenant-tx';
import { invalid, isUuid, notFound, unprocessable } from '../organization/platform/platform.dto';
import { scopesHeld, type TenantActor } from '../organization/tenant/tenant-access';
import type { KycVerification } from './kyc.service';

export interface KycListRequest {
  eventId: string | null;
  status: 'VERIFIED' | 'REVOKED' | null;
  limit: number;
  after: { at: string; id: string } | null;
}

export interface KycListPage {
  data: KycVerification[];
  next_cursor: string | null;
  has_more: boolean;
}

interface KycListRow {
  id: string;
  customer_id: string;
  wallet_id: string | null;
  method: 'DESK' | 'ONLINE';
  agent_id: string;
  id_type: string;
  id_country: string;
  id_last4: string;
  id_expires_on: string;
  status: 'VERIFIED' | 'REVOKED';
  verified_at: Date;
  verified_cursor: string;
  revoked_at: Date | null;
  revoked_by: string | null;
  revoked_reason: string | null;
}

/** Les 4 derniers caractères de la pièce, quoi que la colonne contienne. */
const lastFour = (value: string): string => value.slice(-4);

/** Paramètres de requête : `limit` 1 à 50 (400 sinon), `status` et `event_id` (422), curseur opaque (422). */
export function parseKycList(query: {
  event_id?: string;
  status?: string;
  cursor?: string;
  limit?: string;
}): KycListRequest {
  let limit = 50;
  if (query.limit !== undefined && query.limit !== '') {
    limit = Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50)
      throw invalid('limit : entier de 1 à 50 attendu.');
  }
  let eventId: string | null = null;
  if (query.event_id !== undefined && query.event_id !== '') {
    if (!isUuid(query.event_id)) throw unprocessable('event_id : identifiant attendu.');
    eventId = query.event_id;
  }
  let status: KycListRequest['status'] = null;
  if (query.status !== undefined && query.status !== '') {
    if (query.status !== 'VERIFIED' && query.status !== 'REVOKED')
      throw unprocessable('status : VERIFIED ou REVOKED attendu.');
    status = query.status;
  }
  let after: KycListRequest['after'] = null;
  if (query.cursor !== undefined && query.cursor !== '') {
    try {
      const v = JSON.parse(Buffer.from(query.cursor, 'base64url').toString('utf8')) as {
        t?: unknown;
        i?: unknown;
      };
      if (typeof v.t === 'string' && !Number.isNaN(Date.parse(v.t)) && isUuid(v.i))
        after = { at: v.t, id: v.i };
    } catch {
      // illisible : refusé ci-dessous
    }
    if (!after) throw unprocessable('cursor : curseur invalide.');
  }
  return { eventId, status, limit, after };
}

const encodeCursor = (row: KycListRow): string =>
  Buffer.from(JSON.stringify({ t: row.verified_cursor, i: row.id })).toString('base64url');

/**
 * Liste blanche des champs du schéma `KycVerification` : aucune autre clé. Le motif de révocation (texte libre de
 * l'agent) n'est rendu qu'à l'administrateur du prestataire : `null` pour l'organisateur (décision du porteur du
 * 10/12/2026, ADR-330).
 */
export function toKycListItem(row: KycListRow, withReason: boolean): KycVerification {
  return {
    kyc_verification_id: row.id,
    customer_id: row.customer_id,
    wallet_id: row.wallet_id,
    method: row.method,
    agent_id: row.agent_id,
    id_type: row.id_type,
    id_country: row.id_country.trim(),
    id_last4: lastFour(row.id_last4),
    id_expires_on: row.id_expires_on,
    status: row.status,
    verified_at: row.verified_at.toISOString(),
    revoked_at: row.revoked_at ? row.revoked_at.toISOString() : null,
    revoked_by: row.revoked_by,
    revoked_reason: withReason ? row.revoked_reason : null,
  };
}

@Injectable()
export class KycListService {
  async list(client: TxClient, actor: TenantActor, request: KycListRequest): Promise<KycListPage> {
    const operatorWide = actor.principal.assignments.some(
      (a) =>
        a.role === 'OPERATOR_ADMIN' && a.scopeType === 'OPERATOR' && a.scopeId === actor.operatorId,
    );
    const organizers = scopesHeld(actor.principal, 'ORGANIZER_ADMIN', 'ORGANIZER');
    if (!operatorWide && organizers.length === 0) throw notFound();
    // Organisateur sans prestataire large : l'événement est obligatoire.
    if (!operatorWide && request.eventId === null)
      throw unprocessable('event_id : obligatoire pour un administrateur d’organisateur.');
    if (request.eventId !== null) {
      const event = await client.query<{ organizer_id: string }>(
        'SELECT organizer_id FROM event WHERE id = $1 AND operator_id = $2',
        [request.eventId, actor.operatorId],
      );
      const organizer = event.rows[0]?.organizer_id;
      if (!organizer || (!operatorWide && !organizers.includes(organizer))) throw notFound();
    }
    const { rows } = await client.query<KycListRow>(
      `SELECT k.id, k.customer_id, k.wallet_id, k.method, k.agent_id, k.id_type, k.id_country,
              k.id_last4, k.id_expires_on::text AS id_expires_on, k.status, k.verified_at,
              k.verified_at::text AS verified_cursor,
              k.revoked_at, k.revoked_by, k.revoked_reason
         FROM kyc_verification k
        WHERE k.operator_id = $1
          AND ($2::text IS NULL OR k.status = $2::text)
          AND ($3::uuid IS NULL OR EXISTS (
                SELECT 1 FROM wallet w JOIN ledger l ON l.id = w.ledger_id AND l.scope_type = 'EVENT'
                 WHERE w.id = k.wallet_id AND l.scope_id = $3::uuid AND w.operator_id = $1))
          AND ($4::timestamptz IS NULL OR (k.verified_at, k.id) < ($4::timestamptz, $5::uuid))
        ORDER BY k.verified_at DESC, k.id DESC
        LIMIT $6`,
      [
        actor.operatorId,
        request.status,
        request.eventId,
        request.after?.at ?? null,
        request.after?.id ?? null,
        request.limit + 1,
      ],
    );
    const hasMore = rows.length > request.limit;
    const page = rows.slice(0, request.limit);
    return {
      data: page.map((row) => toKycListItem(row, operatorWide)),
      next_cursor: hasMore ? encodeCursor(page[page.length - 1]!) : null,
      has_more: hasMore,
    };
  }
}
