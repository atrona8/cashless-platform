// `listOtherPaymentLosses` (mission PE, WP04 ; ADR-477) : pertes en vigueur d'un grand livre,
// simples ou groupées, avec leurs achats. Lecture seule, une requête par page. Ni nom de personne
// ni donnée du payeur : aucune colonne de preuve n'est lue.
import { Injectable } from '@nestjs/common';
import type { components } from '@cashless/contracts';
import type { TxClient } from '../db/tenant-tx';
import type { TenantActor } from '../organization/tenant/tenant-access';
import { loadOtherPaymentLedger, type GapListRequest } from './other-payment-gaps.service';

export type OtherPaymentLoss = components['schemas']['OtherPaymentLoss'];

interface LossRow {
  id: string;
  grouped: boolean;
  reason: string | null;
  amount: string;
  recorded_at: Date;
  cursor_at: string;
  other_method: OtherPaymentLoss['other_method'];
  cash_session_id: string;
  purchases: Array<{ other_payment_id: string; amount: number; created_at: string }>;
}

@Injectable()
export class OtherPaymentLossesService {
  async list(
    client: TxClient,
    actor: TenantActor,
    ledgerId: string,
    request: GapListRequest,
  ): Promise<{ data: OtherPaymentLoss[]; next_cursor: string | null; has_more: boolean }> {
    await loadOtherPaymentLedger(client, actor, ledgerId);
    // En vigueur : au moins un achat désigne encore l'écriture (une annulation les libère tous).
    const { rows } = await client.query<LossRow>(
      `WITH page AS (
         SELECT t.id, t.recorded_at, t.metadata ->> 'reason' AS reason
           FROM journal_transaction t
          WHERE t.id IN (SELECT o.loss_tx_id FROM other_payment o
                          WHERE o.ledger_id = $1 AND o.loss_tx_id IS NOT NULL)
            AND ($2::timestamptz IS NULL
                 OR (t.recorded_at, t.id) < ($2::timestamptz, $3::uuid))
          ORDER BY t.recorded_at DESC, t.id DESC
          LIMIT $4)
       SELECT p.id, g.loss_tx_id IS NOT NULL AS grouped, coalesce(g.reason, p.reason) AS reason,
              (SELECT sum(x.amount) FROM posting x JOIN account a ON a.id = x.account_id
                WHERE x.transaction_id = p.id
                  AND a.code IN ('L-OPE-PERTES', 'L-ORG-PERTES'))::text AS amount,
              p.recorded_at, p.recorded_at::text AS cursor_at,
              d.other_method, d.cash_session_id, d.purchases
         FROM page p
         LEFT JOIN other_payment_group_loss g ON g.loss_tx_id = p.id
        CROSS JOIN LATERAL (
              SELECT min(o.other_method) AS other_method,
                     (array_agg(o.cash_session_id))[1] AS cash_session_id,
                     json_agg(json_build_object('other_payment_id', o.id, 'amount', o.amount,
                                                'created_at', o.created_at)
                              ORDER BY o.created_at, o.id) AS purchases
                FROM other_payment o WHERE o.loss_tx_id = p.id) d
        ORDER BY p.recorded_at DESC, p.id DESC`,
      [ledgerId, request.after?.at ?? null, request.after?.id ?? null, request.limit + 1],
    );
    const hasMore = rows.length > request.limit;
    const page = rows.slice(0, request.limit);
    const last = page[page.length - 1];
    return {
      data: page.map((row) => ({
        loss_transaction_id: row.id,
        kind: row.grouped ? ('GROUP' as const) : ('SINGLE' as const),
        amount: Number(row.amount),
        other_method: row.other_method,
        cash_session_id: row.cash_session_id,
        reason: row.reason ?? '',
        created_at: row.recorded_at.toISOString(),
        purchases: row.purchases.map((p) => ({
          other_payment_id: p.other_payment_id,
          amount: p.amount,
          created_at: new Date(p.created_at).toISOString(),
        })),
      })),
      next_cursor:
        hasMore && last
          ? Buffer.from(JSON.stringify({ t: last.cursor_at, i: last.id })).toString('base64url')
          : null,
      has_more: hasMore,
    };
  }
}
