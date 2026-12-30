// Achats « Autre » sans ligne de relevé (`listOtherPaymentGaps`, ADR-351). Lecture seule de la vue
// `other_payment_gap` (RLS du prestataire), qui fait seule le calcul de l'écart. Aucune colonne de
// la preuve (suffixe, photo) ni du valideur n'est lue. Portée : `OPERATOR_ADMIN` d'attribution
// OPERATOR sur CE prestataire, ou `ORGANIZER_ADMIN` de l'organisateur de l'événement du grand livre
// ; sinon `404` neutre. Mission PE (ADR-477) : chaque ligne dit la voie de perte possible, l'état
// étant calculé une fois par caisse et par moyen de la page.
import { Injectable } from '@nestjs/common';
import type { components } from '@cashless/contracts';
import type { TxClient } from '../db/tenant-tx';
import {
  invalid,
  isCursorTime,
  isUuid,
  notFound,
  unprocessable,
} from '../organization/platform/platform.dto';
import { scopesHeld, type TenantActor } from '../organization/tenant/tenant-access';
import { transitBalance } from './other-payment-loss-common';

export type OtherPaymentGap = components['schemas']['OtherPaymentGap'];

export interface GapListRequest {
  limit: number;
  after: { at: string; id: string } | null;
}

export interface EventLedger {
  eventId: string;
}

/**
 * Grand livre d'événement du prestataire, à la portée de la personne ; tout autre cas : `404`
 * neutre.
 */
export async function loadOtherPaymentLedger(
  client: TxClient,
  actor: TenantActor,
  ledgerId: string,
): Promise<EventLedger> {
  const { rows } = await client.query<{
    event_id: string;
    organizer_id: string;
  }>(
    `SELECT e.id AS event_id, e.organizer_id
       FROM ledger l JOIN event e ON e.id = l.scope_id AND e.operator_id = l.operator_id
      WHERE l.id = $1 AND l.scope_type = 'EVENT' AND l.operator_id = $2`,
    [ledgerId, actor.operatorId],
  );
  const found = rows[0];
  if (!found) throw notFound();
  const operatorWide = actor.principal.assignments.some(
    (a) =>
      a.role === 'OPERATOR_ADMIN' && a.scopeType === 'OPERATOR' && a.scopeId === actor.operatorId,
  );
  if (
    !operatorWide &&
    !scopesHeld(actor.principal, 'ORGANIZER_ADMIN', 'ORGANIZER').includes(found.organizer_id)
  )
    throw notFound();
  return { eventId: found.event_id };
}

/** `limit` 1 à 200 (400 sinon), curseur opaque (422). */
export function parseGapList(query: { cursor?: string; limit?: string }): GapListRequest {
  let limit = 50;
  if (query.limit !== undefined && query.limit !== '') {
    limit = Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 200)
      throw invalid('limit : entier de 1 à 200 attendu.');
  }
  let after: GapListRequest['after'] = null;
  if (query.cursor !== undefined && query.cursor !== '') {
    try {
      const v = JSON.parse(Buffer.from(query.cursor, 'base64url').toString('utf8')) as {
        t?: unknown;
        i?: unknown;
      };
      if (isCursorTime(v.t) && isUuid(v.i)) after = { at: v.t, id: v.i };
    } catch {
      // illisible : refusé ci-dessous
    }
    if (!after) throw unprocessable('cursor : curseur invalide.');
  }
  return { limit, after };
}

interface GapRow {
  other_payment_id: string;
  ledger_id: string;
  tx_id: string;
  other_method: OtherPaymentGap['other_method'];
  amount: string;
  created_at: Date;
  created_cursor: string;
  cash_session_id: string;
  shortfall: string | null;
  room: string | null;
  remaining_count: number | null;
  remaining_sum: string | null;
}

/** `interfaces.md` §4 : voie possible et montant maximal par cette voie. */
export function lossMode(row: {
  amount: number;
  shortfall: number;
  room: number | null;
  remaining: number;
  remainingSum: number;
  /** Solde d'`A-TRANSIT` : au-delà, la demande serait refusée. */
  transit: number;
}): { loss_mode: 'SINGLE' | 'GROUP' | 'NONE'; loss_max_amount: number } {
  const none = { loss_mode: 'NONE', loss_max_amount: 0 } as const;
  const room = row.room ?? 0;
  if (room <= 0 || row.transit <= 0) return none;
  if (row.shortfall > 0 && row.remaining > 1) {
    const amount = Math.min(room, row.remainingSum);
    // Le montant groupé ne se réduit pas : tout ou rien.
    return amount > row.transit ? none : { loss_mode: 'GROUP', loss_max_amount: amount };
  }
  return { loss_mode: 'SINGLE', loss_max_amount: Math.min(room, row.amount, row.transit) };
}

@Injectable()
export class OtherPaymentGapsService {
  async list(
    client: TxClient,
    actor: TenantActor,
    ledgerId: string,
    request: GapListRequest,
  ): Promise<{ data: OtherPaymentGap[]; next_cursor: string | null; has_more: boolean }> {
    await loadOtherPaymentLedger(client, actor, ledgerId);
    const { rows } = await client.query<GapRow>(
      `WITH page AS (
         SELECT g.* FROM other_payment_gap g
          WHERE g.ledger_id = $1
            AND ($2::timestamptz IS NULL
                 OR (g.created_at, g.other_payment_id) < ($2::timestamptz, $3::uuid))
          ORDER BY g.created_at DESC, g.other_payment_id DESC
          LIMIT $4),
       state AS MATERIALIZED (
         SELECT k.cash_session_id, k.other_method, s.shortfall::text, s.room::text,
                cardinality(s.remaining_ids) AS remaining_count,
                (SELECT coalesce(sum(o.amount), 0) FROM other_payment o
                  WHERE o.id = ANY (s.remaining_ids))::text AS remaining_sum
           FROM (SELECT DISTINCT cash_session_id, other_method FROM page) k
          CROSS JOIN LATERAL other_payment_loss_state(k.cash_session_id, k.other_method) s)
       SELECT p.other_payment_id, p.ledger_id, p.tx_id, p.other_method, p.amount::text,
              p.created_at, p.created_at::text AS created_cursor, p.cash_session_id,
              s.shortfall, s.room, s.remaining_count, s.remaining_sum
         FROM page p
         LEFT JOIN state s USING (cash_session_id, other_method)
        ORDER BY p.created_at DESC, p.other_payment_id DESC`,
      [ledgerId, request.after?.at ?? null, request.after?.id ?? null, request.limit + 1],
    );
    const hasMore = rows.length > request.limit;
    const page = rows.slice(0, request.limit);
    const last = page[page.length - 1];
    const transit = page.length > 0 ? await transitBalance(client, ledgerId) : 0;
    return {
      // Liste blanche des champs du schéma : aucune autre clé.
      data: page.map((row) => ({
        other_payment_id: row.other_payment_id,
        ledger_id: row.ledger_id,
        tx_id: row.tx_id,
        other_method: row.other_method,
        amount: Number(row.amount),
        created_at: row.created_at.toISOString(),
        cash_session_id: row.cash_session_id,
        ...lossMode({
          amount: Number(row.amount),
          shortfall: Number(row.shortfall ?? 0),
          room: row.room === null ? null : Number(row.room),
          remaining: row.remaining_count ?? 0,
          remainingSum: Number(row.remaining_sum ?? 0),
          transit,
        }),
        remaining_count: row.remaining_count ?? 0,
      })),
      next_cursor:
        hasMore && last
          ? Buffer.from(
              JSON.stringify({ t: last.created_cursor, i: last.other_payment_id }),
            ).toString('base64url')
          : null,
      has_more: hasMore,
    };
  }
}
