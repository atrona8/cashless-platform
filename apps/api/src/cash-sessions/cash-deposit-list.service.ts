// Liste des dépôts en banque des espèces d'un grand livre (mission 14k, WP04 ; `listCashDeposits`, ADR-330).
// Lecture seule des demandes d'approbation `CASH_DEPOSIT` (sous la RLS du prestataire, requêtes paramétrées).
// Portée : `OPERATOR_ADMIN` d'attribution OPERATOR sur CE prestataire (tout grand livre d'événement), ou
// `ORGANIZER_ADMIN` de l'organisateur de l'événement du grand livre ; sinon (ou grand livre inconnu, d'un autre
// prestataire, ou qui n'est pas celui d'un événement) : `404` neutre. Aucune colonne de chaîne d'audit n'est lue ;
// ni `decision_note` ni `failure_*` ne sont rendus (hors schéma `CashDeposit`).
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../db/tenant-tx';
import { invalid, isUuid, notFound, unprocessable } from '../organization/platform/platform.dto';
import { scopesHeld, type TenantActor } from '../organization/tenant/tenant-access';

const STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'EXECUTED', 'FAILED'] as const;
type Status = (typeof STATUSES)[number];

export interface CashDepositListRequest {
  status: Status | null;
  limit: number;
  after: { at: string; id: string } | null;
}

export interface CashDeposit {
  approval_request_id: string;
  status: Status;
  amount: number;
  currency: string;
  bank_reference: string;
  requested_by: string;
  requested_at: string;
  decided_by: string | null;
  decided_at: string | null;
  transaction_id: string | null;
}

interface CashDepositRow {
  id: string;
  status: Status;
  amount: string;
  bank_reference: string;
  currency: string;
  requested_by: string;
  requested_at: Date;
  requested_cursor: string;
  decided_by: string | null;
  decided_at: Date | null;
  executed_tx_id: string | null;
}

/** `limit` 1 à 200 (comme `Limit` du contrat ; 400 sinon), `status` (422), curseur opaque (422). */
export function parseCashDepositList(query: {
  status?: string;
  cursor?: string;
  limit?: string;
}): CashDepositListRequest {
  let limit = 50;
  if (query.limit !== undefined && query.limit !== '') {
    limit = Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 200)
      throw invalid('limit : entier de 1 à 200 attendu.');
  }
  let status: Status | null = null;
  if (query.status !== undefined && query.status !== '') {
    if (!(STATUSES as readonly string[]).includes(query.status))
      throw unprocessable(`status : ${STATUSES.join(', ')} attendu.`);
    status = query.status as Status;
  }
  let after: CashDepositListRequest['after'] = null;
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
  return { status, limit, after };
}

/** Liste blanche des champs du schéma `CashDeposit` : aucune autre clé. */
export function toCashDeposit(row: CashDepositRow): CashDeposit {
  return {
    approval_request_id: row.id,
    status: row.status,
    amount: Number(row.amount),
    currency: row.currency.trim(),
    bank_reference: row.bank_reference,
    requested_by: row.requested_by,
    requested_at: row.requested_at.toISOString(),
    decided_by: row.decided_by,
    decided_at: row.decided_at ? row.decided_at.toISOString() : null,
    transaction_id: row.executed_tx_id,
  };
}

@Injectable()
export class CashDepositListService {
  async list(
    client: TxClient,
    actor: TenantActor,
    ledgerId: string,
    request: CashDepositListRequest,
  ): Promise<{ data: CashDeposit[]; next_cursor: string | null; has_more: boolean }> {
    const ledger = await client.query<{ currency: string; organizer_id: string }>(
      `SELECT trim(l.currency) AS currency, e.organizer_id
         FROM ledger l JOIN event e ON e.id = l.scope_id AND e.operator_id = l.operator_id
        WHERE l.id = $1 AND l.scope_type = 'EVENT' AND l.operator_id = $2`,
      [ledgerId, actor.operatorId],
    );
    const found = ledger.rows[0];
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
    const { rows } = await client.query<CashDepositRow>(
      `SELECT r.id, r.status, (r.payload->>'amount') AS amount, (r.payload->>'bank_reference') AS bank_reference,
              $2::text AS currency, r.requested_by, r.requested_at, r.requested_at::text AS requested_cursor,
              r.decided_by, r.decided_at, r.executed_tx_id
         FROM approval_request r
        WHERE r.operator_id = $1 AND r.action = 'CASH_DEPOSIT' AND r.target_id = $3::uuid
          AND ($4::text IS NULL OR r.status = $4::text)
          AND ($5::timestamptz IS NULL OR (r.requested_at, r.id) < ($5::timestamptz, $6::uuid))
        ORDER BY r.requested_at DESC, r.id DESC
        LIMIT $7`,
      [
        actor.operatorId,
        found.currency,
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
      data: page.map(toCashDeposit),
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
