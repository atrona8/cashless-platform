// Liste des corrections de recharges en espèces d'un événement (mission RE, lot WP07 ; FR-018 ;
// `listCashTopupCorrections`). Lecture seule sous la RLS du prestataire. Aucun solde ni théorique de caisse,
// aucune donnée du festivalier : l'ancien montant est celui des écritures de la recharge visée.
// Portée : `SUPERVISOR` ou `ORGANIZER_ADMIN` de l'événement ; événement inconnu, d'un autre prestataire ou
// hors de cette portée : `404` neutre.
import { Injectable } from '@nestjs/common';
import type { components } from '@cashless/contracts';
import { eventChain, MANAGER_ROLES } from '../../cash-sessions/cash-session-read.service';
import type { TxClient } from '../../db/tenant-tx';
import { exercisedRole } from '../../identity/scope-resolver';
import {
  invalid,
  isCursorTime,
  isUuid,
  notFound,
  unprocessable,
} from '../../organization/platform/platform.dto';
import type { TenantActor } from '../../organization/tenant/tenant-access';

type Correction = components['schemas']['CashTopupCorrection'];
type Page = components['schemas']['CashTopupCorrectionPage'];

export interface CorrectionListRequest {
  cashierId: string | null;
  supervisorId: string | null;
  from: string | null;
  to: string | null;
  limit: number;
  after: { at: string; id: string } | null;
}

const INSTANT = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/;

function single(name: string, raw: unknown): string | null {
  if (raw === undefined) return null;
  if (typeof raw !== 'string' || raw === '')
    throw unprocessable(`${name} : valeur unique attendue.`);
  return raw;
}

function person(name: string, raw: unknown): string | null {
  const value = single(name, raw);
  if (value !== null && !isUuid(value))
    throw unprocessable(`${name} : identifiant (uuid) attendu.`);
  return value;
}

/** Instant avec fuseau, d'un jour qui existe (`2026-02-30` déborderait sur mars en JavaScript). */
function instant(name: string, raw: unknown): string | null {
  const value = single(name, raw);
  if (value === null) return null;
  const match = INSTANT.exec(value);
  const ms = Date.parse(value);
  if (match && !Number.isNaN(ms)) {
    const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const at = new Date(ms);
    // Année 1 à 9999 en temps universel : le décalage peut en sortir, et la base répondrait 500.
    const inRange = at.getUTCFullYear() >= 1 && at.getUTCFullYear() <= 9999;
    if (inRange && new Date(Date.UTC(year, month - 1, day)).getUTCDate() === day)
      return at.toISOString();
  }
  throw unprocessable(`${name} : instant ISO 8601 attendu.`);
}

/** `limit` 1 à 200 (400 sinon) ; filtres et curseur opaque invalides : 422 (contrat). */
export function parseCorrectionList(query: Record<string, unknown>): CorrectionListRequest {
  let limit = 50;
  if (query.limit !== undefined && query.limit !== '') {
    limit = Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 200)
      throw invalid('limit : entier de 1 à 200 attendu.');
  }
  const cursor = single('cursor', query.cursor);
  let after: CorrectionListRequest['after'] = null;
  if (cursor !== null) {
    try {
      const v = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
        t?: unknown;
        i?: unknown;
      };
      if (isCursorTime(v.t) && isUuid(v.i)) after = { at: v.t, id: v.i };
    } catch {
      // illisible : refusé ci-dessous
    }
    if (!after) throw unprocessable('cursor : curseur invalide.');
  }
  return {
    cashierId: person('cashier_id', query.cashier_id),
    supervisorId: person('supervisor_id', query.supervisor_id),
    from: instant('from', query.from),
    to: instant('to', query.to),
    limit,
    after,
  };
}

interface CorrectionRow {
  id: string;
  created_at: Date;
  created_cursor: string;
  wrong_tx_id: string;
  reversal_tx_id: string;
  corrected_tx_id: string | null;
  old_amount: string;
  corrected_amount: string | null;
  currency: string;
  reason: Correction['reason'];
  requested_by: string;
  cashier_name: string | null;
  approved_by: string;
  supervisor_name: string | null;
  cash_session_id: string;
}

/** Liste blanche des champs du schéma `CashTopupCorrection` : aucune autre clé. */
function toCorrection(row: CorrectionRow): Correction {
  return {
    correction_id: row.id,
    created_at: row.created_at.toISOString(),
    wrong_transaction_id: row.wrong_tx_id,
    reversal_transaction_id: row.reversal_tx_id,
    corrected_transaction_id: row.corrected_tx_id,
    old_amount: Number(row.old_amount),
    new_amount: row.corrected_amount === null ? null : Number(row.corrected_amount),
    currency: row.currency,
    reason: row.reason,
    cashier_id: row.requested_by,
    ...(row.cashier_name === null ? {} : { cashier_name: row.cashier_name }),
    supervisor_id: row.approved_by,
    ...(row.supervisor_name === null ? {} : { supervisor_name: row.supervisor_name }),
    cash_session_id: row.cash_session_id,
  };
}

@Injectable()
export class CashCorrectionsListService {
  async list(
    client: TxClient,
    actor: TenantActor,
    eventId: string,
    request: CorrectionListRequest,
  ): Promise<Page> {
    const event = await client.query('SELECT 1 FROM event WHERE id = $1 AND operator_id = $2', [
      eventId,
      actor.operatorId,
    ]);
    if (event.rows.length === 0) throw notFound();
    const chain = await eventChain(client, eventId);
    if (!exercisedRole(actor.principal, MANAGER_ROLES, chain)) throw notFound();
    const { rows } = await client.query<CorrectionRow>(
      `SELECT c.id, c.created_at, c.created_at::text AS created_cursor, c.wrong_tx_id,
              c.reversal_tx_id, c.corrected_tx_id, c.corrected_amount::text AS corrected_amount,
              (SELECT sum(p.amount)::text FROM posting p
                WHERE p.transaction_id = c.wrong_tx_id
                  AND p.account_id = s.cash_account_id) AS old_amount,
              trim(l.currency) AS currency, c.reason, c.requested_by, cu.display_name AS cashier_name,
              c.approved_by, su.display_name AS supervisor_name, c.cash_session_id
         FROM cash_topup_correction c
         JOIN cash_session s ON s.cash_session_id = c.cash_session_id
         JOIN ledger l ON l.id = c.ledger_id
         LEFT JOIN app_user cu ON cu.id = c.requested_by
         LEFT JOIN app_user su ON su.id = c.approved_by
        WHERE c.operator_id = $1 AND c.event_id = $2 AND c.reversal_tx_id IS NOT NULL
          AND ($3::uuid IS NULL OR c.requested_by = $3::uuid)
          AND ($4::uuid IS NULL OR c.approved_by = $4::uuid)
          AND ($5::timestamptz IS NULL OR c.created_at >= $5::timestamptz)
          AND ($6::timestamptz IS NULL OR c.created_at < $6::timestamptz)
          AND ($7::timestamptz IS NULL OR (c.created_at, c.id) < ($7::timestamptz, $8::uuid))
        ORDER BY c.created_at DESC, c.id DESC
        LIMIT $9`,
      [
        actor.operatorId,
        eventId,
        request.cashierId,
        request.supervisorId,
        request.from,
        request.to,
        request.after?.at ?? null,
        request.after?.id ?? null,
        request.limit + 1,
      ],
    );
    const hasMore = rows.length > request.limit;
    const page = rows.slice(0, request.limit);
    const last = page[page.length - 1];
    return {
      data: page.map(toCorrection),
      next_cursor:
        hasMore && last
          ? Buffer.from(JSON.stringify({ t: last.created_cursor, i: last.id })).toString(
              'base64url',
            )
          : null,
      has_more: hasMore,
    };
  }
}
