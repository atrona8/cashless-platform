// `listPspSettlements` (mission MU, WP10) : demandes `PSP_SETTLEMENT` d'un grand livre, sous la
// RLS de son prestataire. Mêmes paramètres et curseur que `listCashDeposits`. Liste blanche des
// champs du schéma `PspSettlement` : ni note de décision ni motif d'échec.
import { Injectable } from '@nestjs/common';
import type { CashDepositListRequest } from '../cash-sessions/cash-deposit-list.service';
import type { TxClient } from '../db/tenant-tx';
import { notFound } from '../organization/platform/platform.dto';

export interface PspSettlement {
  approval_request_id: string;
  status: string;
  channel: string;
  amount: number;
  currency: string;
  bank_reference: string;
  requested_by: string;
  requested_at: string;
  decided_by: string | null;
  decided_at: string | null;
  transaction_id: string | null;
}

interface Row {
  id: string;
  status: string;
  channel: string;
  amount: string;
  bank_reference: string;
  requested_by: string;
  requested_at: Date;
  requested_cursor: string;
  decided_by: string | null;
  decided_at: Date | null;
  executed_tx_id: string | null;
}

@Injectable()
export class PspSettlementListService {
  async list(
    client: TxClient,
    operatorId: string,
    ledgerId: string,
    request: CashDepositListRequest,
  ): Promise<{ data: PspSettlement[]; next_cursor: string | null; has_more: boolean }> {
    const ledger = await client.query<{ currency: string }>(
      `SELECT trim(currency) AS currency FROM ledger
        WHERE id = $1 AND scope_type = 'EVENT' AND operator_id = $2`,
      [ledgerId, operatorId],
    );
    const found = ledger.rows[0];
    if (!found) throw notFound();
    const { rows } = await client.query<Row>(
      `SELECT r.id, r.status, r.payload->>'channel' AS channel, r.payload->>'amount' AS amount,
              r.payload->>'bank_reference' AS bank_reference, r.requested_by, r.requested_at,
              r.requested_at::text AS requested_cursor, r.decided_by, r.decided_at,
              r.executed_tx_id
         FROM approval_request r
        WHERE r.operator_id = $1 AND r.action = 'PSP_SETTLEMENT' AND r.target_id = $2::uuid
          AND ($3::text IS NULL OR r.status = $3::text)
          AND ($4::timestamptz IS NULL OR (r.requested_at, r.id) < ($4::timestamptz, $5::uuid))
        ORDER BY r.requested_at DESC, r.id DESC
        LIMIT $6`,
      [
        operatorId,
        ledgerId,
        request.status,
        request.after?.at ?? null,
        request.after?.id ?? null,
        request.limit + 1,
      ],
    );
    const hasMore = rows.length > request.limit;
    const page = rows.slice(0, request.limit);
    const last = page[page.length - 1];
    return {
      data: page.map((row) => ({
        approval_request_id: row.id,
        status: row.status,
        channel: row.channel,
        amount: Number(row.amount),
        currency: found.currency,
        bank_reference: row.bank_reference,
        requested_by: row.requested_by,
        requested_at: row.requested_at.toISOString(),
        decided_by: row.decided_by,
        decided_at: row.decided_at ? row.decided_at.toISOString() : null,
        transaction_id: row.executed_tx_id,
      })),
      next_cursor:
        hasMore && last
          ? Buffer.from(JSON.stringify({ t: last.requested_cursor, i: last.id })).toString(
              'base64url',
            )
          : null,
      has_more: hasMore,
    };
  }
}
