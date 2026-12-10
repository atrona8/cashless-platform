// Liste des portefeuilles de l'app bloqués par une contestation (mission 14m, WP04 ; `listBlockedAppWallets`, OPE-14,
// ADR-334). Lecture seule, sous la RLS du prestataire, requêtes paramétrées, aucune fonction de base nouvelle.
// Portée : `OPERATOR_ADMIN` d'attribution OPERATOR sur CE prestataire (404 neutre sinon). Aucune donnée personnelle :
// ni numéro de téléphone, ni identifiant de festivalier, ni référence du fournisseur de paiement n'est lu ni rendu.
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../db/tenant-tx';
import { invalid, isUuid, notFound, unprocessable } from '../organization/platform/platform.dto';
import type { TenantActor } from '../organization/tenant/tenant-access';

export type BlockedWalletCause = 'CHARGEBACK' | 'CHARGEBACK_AND_OTHER';
const CAUSES: readonly string[] = ['CHARGEBACK', 'CHARGEBACK_AND_OTHER'];

export interface BlockedWalletsRequest {
  eventId: string | null;
  cause: BlockedWalletCause | null;
  limit: number;
  after: { at: string; id: string } | null;
}

export interface BlockedAppWallet {
  wallet_id: string;
  event_id: string;
  ledger_id: string;
  currency: string;
  blocked_at: string;
  cause: BlockedWalletCause;
  chargeback_count: number;
  chargeback_amount: number;
  unblockable: boolean;
  pending_request_id: string | null;
}

export interface BlockedWalletsPage {
  data: BlockedAppWallet[];
  next_cursor: string | null;
  has_more: boolean;
}

interface BlockedWalletRow {
  wallet_id: string;
  event_id: string;
  ledger_id: string;
  currency: string;
  blocked_at: Date;
  blocked_cursor: string;
  cause: BlockedWalletCause;
  chargeback_count: string;
  chargeback_amount: string;
  unblockable: boolean;
  pending_request_id: string | null;
}

/** Paramètres de requête : `limit` 1 à 50 (400 sinon), `event_id` et `cause` (422), curseur opaque (422). */
export function parseBlockedWallets(query: {
  event_id?: string;
  cause?: string;
  cursor?: string;
  limit?: string;
}): BlockedWalletsRequest {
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
  let cause: BlockedWalletCause | null = null;
  if (query.cause !== undefined && query.cause !== '') {
    if (!CAUSES.includes(query.cause))
      throw unprocessable('cause : CHARGEBACK ou CHARGEBACK_AND_OTHER attendu.');
    cause = query.cause as BlockedWalletCause;
  }
  let after: BlockedWalletsRequest['after'] = null;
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
  return { eventId, cause, limit, after };
}

const encodeCursor = (row: BlockedWalletRow): string =>
  Buffer.from(JSON.stringify({ t: row.blocked_cursor, i: row.wallet_id })).toString('base64url');

/** Liste blanche des champs du schéma `BlockedAppWallet` : aucune autre clé. */
export function toBlockedAppWallet(row: BlockedWalletRow): BlockedAppWallet {
  return {
    wallet_id: row.wallet_id,
    event_id: row.event_id,
    ledger_id: row.ledger_id,
    currency: row.currency.trim(),
    blocked_at: row.blocked_at.toISOString(),
    cause: row.cause,
    chargeback_count: Number(row.chargeback_count),
    chargeback_amount: Number(row.chargeback_amount),
    unblockable: row.unblockable,
    pending_request_id: row.pending_request_id,
  };
}

@Injectable()
export class BlockedWalletsService {
  async list(
    client: TxClient,
    actor: TenantActor,
    request: BlockedWalletsRequest,
  ): Promise<BlockedWalletsPage> {
    const operatorWide = actor.principal.assignments.some(
      (a) =>
        a.role === 'OPERATOR_ADMIN' && a.scopeType === 'OPERATOR' && a.scopeId === actor.operatorId,
    );
    if (!operatorWide) throw notFound();
    const { rows } = await client.query<BlockedWalletRow>(
      `SELECT w.id AS wallet_id, l.scope_id AS event_id, w.ledger_id, l.currency,
              min(c.blocked_at) AS blocked_at, min(c.blocked_at)::text AS blocked_cursor,
              CASE WHEN w.other_block THEN 'CHARGEBACK_AND_OTHER' ELSE 'CHARGEBACK' END AS cause,
              count(*)::text AS chargeback_count, sum(c.amount)::text AS chargeback_amount,
              NOT w.other_block AS unblockable,
              (SELECT r.id FROM approval_request r
                WHERE r.operator_id = $1 AND r.action = 'WALLET_UNBLOCK' AND r.target_id = w.id
                  AND r.status = 'PENDING' AND r.expires_at >= clock_timestamp()
                ORDER BY r.requested_at DESC, r.id DESC LIMIT 1) AS pending_request_id
         FROM wallet w
         JOIN ledger l ON l.id = w.ledger_id AND l.scope_type = 'EVENT'
         JOIN psp_topup t ON t.wallet_id = w.id
         JOIN psp_chargeback c ON c.psp_topup_id = t.psp_topup_id
          AND c.wallet_blocked AND c.unblocked_by_request IS NULL
        WHERE w.operator_id = $1 AND w.status = 'BLOCKED'
          AND ($2::uuid IS NULL OR l.scope_id = $2::uuid)
          AND ($3::text IS NULL
               OR ($3 = 'CHARGEBACK_AND_OTHER') = w.other_block)
        GROUP BY w.id, l.scope_id, w.ledger_id, l.currency, w.other_block
       HAVING ($4::timestamptz IS NULL
               OR (min(c.blocked_at), w.id) < ($4::timestamptz, $5::uuid))
        ORDER BY min(c.blocked_at) DESC, w.id DESC
        LIMIT $6`,
      [
        actor.operatorId,
        request.eventId,
        request.cause,
        request.after?.at ?? null,
        request.after?.id ?? null,
        request.limit + 1,
      ],
    );
    const hasMore = rows.length > request.limit;
    const page = rows.slice(0, request.limit);
    return {
      data: page.map(toBlockedAppWallet),
      next_cursor: hasMore ? encodeCursor(page[page.length - 1]!) : null,
      has_more: hasMore,
    };
  }
}
