// Redevance de la plateforme (mission 14i, WP04 ; FR-008 à FR-014, NFR-002, NFR-003 ; ADR-328). AUCUNE écriture au
// grand livre (ni posting ni journal_transaction) : la créance reste ouverte, le rapprochement est reporté (mission
// F). Les transitions passent par `royalty_line_transition` (SECURITY DEFINER) : l'API n'écrit jamais la table.
// Les actions de la plateforme tournent en transaction de plateforme, celles du prestataire en transaction
// cloisonnée ; la base refuse l'inverse. Échéance de contestation calculée à la lecture (aucun travailleur).
// A FAIRE RELIRE PAR UNE PERSONNE (route d'écriture sur l'argent dû à la plateforme, délai de contestation).
import { Injectable } from '@nestjs/common';
import { AuditService, type AuditAction, type AuditContext } from '../audit/audit.service';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import {
  DEFAULT_CONTEST_DAYS,
  royaltyDto,
  type RoyaltyListFilter,
  type RoyaltyRow,
} from './royalty.dto';

export type RoyaltyAction = 'VALIDATE' | 'BLOCK' | 'UNBLOCK' | 'CONTEST' | 'CONFIRM_PAYMENT';

const AUDIT_ACTION: Record<RoyaltyAction, AuditAction> = {
  VALIDATE: 'ROYALTY_LINE_VALIDATED',
  BLOCK: 'ROYALTY_LINE_BLOCKED',
  UNBLOCK: 'ROYALTY_LINE_UNBLOCKED',
  CONTEST: 'ROYALTY_LINE_CONTESTED',
  CONFIRM_PAYMENT: 'ROYALTY_PAYMENT_CONFIRMED',
};

// Une ligne CONTESTED dont l'échéance est passée est rendue et comptée TO_VALIDATE, avec `contest_expired`.
const SELECT = `SELECT id, operator_id, operator_name, event_id, event_name, currency,
  amount_ttc::text, amount_ht::text, amount_tax::text,
  CASE WHEN status = 'CONTESTED' AND contest_deadline <= clock_timestamp() THEN 'TO_VALIDATE' ELSE status END AS status,
  (contested_at IS NOT NULL AND status IN ('CONTESTED', 'TO_VALIDATE')
     AND contest_deadline <= clock_timestamp()) AS contest_expired,
  block_reason, contest_reason, contested_at, contest_deadline, validation_note,
  to_char(paid_on, 'YYYY-MM-DD') AS paid_on, payment_reference, created_at, updated_at
  FROM royalty_line`;
const EFFECTIVE = `CASE WHEN status = 'CONTESTED' AND contest_deadline <= clock_timestamp()
  THEN 'TO_VALIDATE' ELSE status END`;

@Injectable()
export class RoyaltyService {
  constructor(private readonly audit: AuditService) {}

  async list(client: TxClient, filter: RoyaltyListFilter, offset: number, limit: number) {
    const params: unknown[] = [];
    const where: string[] = [];
    if (filter.status) {
      params.push(filter.status);
      where.push(`${EFFECTIVE} = $${params.length}`);
    }
    if (filter.operatorId) {
      params.push(filter.operatorId);
      where.push(`operator_id = $${params.length}`);
    }
    params.push(limit, offset);
    const { rows } = await client.query<RoyaltyRow>(
      `${SELECT}${where.length ? ` WHERE ${where.join(' AND ')}` : ''}
       ORDER BY created_at DESC, id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    return rows;
  }

  async find(client: TxClient, lineId: string): Promise<RoyaltyRow | null> {
    const { rows } = await client.query<RoyaltyRow>(`${SELECT} WHERE id = $1`, [lineId]);
    return rows[0] ?? null;
  }

  async get(client: TxClient, lineId: string) {
    const row = await this.find(client, lineId);
    if (!row) throw new ProblemException('NOT_FOUND');
    return royaltyDto(row);
  }

  /**
   * Transition par la fonction de la base ; la base refuse un rôle qui n'est pas le bon (404), un état (409), un texte
   * (422). `chainOperatorId` : chaîne d'audit (le prestataire pour son action, la plateforme — null — sinon).
   */
  async transition(
    client: TxClient,
    lineId: string,
    action: RoyaltyAction,
    input: {
      actorId: string;
      text?: string | null;
      paidOn?: string | null;
      reference?: string | null;
      payoutId?: string | null;
    },
    audit: AuditContext,
    chainOperatorId: string | null,
  ) {
    const before = await this.find(client, lineId);
    if (!before) throw new ProblemException('NOT_FOUND');
    const args = [
      lineId,
      action,
      input.actorId,
      input.text ?? null,
      input.paidOn ?? null,
      input.reference ?? null,
    ];
    // Le paiement lie le versement (septième argument, ADR-413) ; les actions de la plateforme
    // gardent la signature à six arguments, la seule que son rôle peut exécuter.
    if (action === 'CONFIRM_PAYMENT')
      await client.query(`SELECT royalty_line_transition($1, $2, $3, $4, $5::date, $6, $7::uuid)`, [
        ...args,
        input.payoutId ?? null,
      ]);
    else await client.query(`SELECT royalty_line_transition($1, $2, $3, $4, $5::date, $6)`, args);
    const after = (await this.find(client, lineId))!;
    // Jamais le texte libre (motif, note) : la ligne le porte déjà ; ici l'état, le montant et la référence.
    await this.audit.record(client, {
      ...audit,
      operatorId: chainOperatorId,
      action: AUDIT_ACTION[action],
      objectType: 'royalty_line',
      objectId: lineId,
      before: { status: before.status },
      after: {
        status: after.status,
        operator_id: after.operator_id,
        event_id: after.event_id,
        amount_ttc: Number(after.amount_ttc),
        ...(action === 'CONFIRM_PAYMENT'
          ? { paid_on: after.paid_on, payout_id: input.payoutId ?? null }
          : {}),
      },
    });
    return royaltyDto(after);
  }

  // ------------------------------------------------------------------ Délai de contestation

  private async assertOperator(client: TxClient, operatorId: string): Promise<void> {
    const { rowCount } = await client.query(
      `SELECT 1 FROM party WHERE id = $1 AND kind = 'OPERATOR'`,
      [operatorId],
    );
    if (!rowCount) throw new ProblemException('NOT_FOUND');
  }

  async delay(client: TxClient, operatorId: string) {
    await this.assertOperator(client, operatorId);
    const { rows } = await client.query<{ days: number }>(
      `SELECT days FROM royalty_contest_delay WHERE operator_id = $1`,
      [operatorId],
    );
    return delayDto(operatorId, rows[0]?.days ?? null);
  }

  async setDelay(
    client: TxClient,
    operatorId: string,
    days: number,
    actor: { userId: string },
    audit: AuditContext,
  ) {
    await this.assertOperator(client, operatorId);
    const { rows: previous } = await client.query<{ days: number }>(
      `SELECT days FROM royalty_contest_delay WHERE operator_id = $1`,
      [operatorId],
    );
    await client.query(
      `INSERT INTO royalty_contest_delay (operator_id, days, updated_by) VALUES ($1, $2, $3)
       ON CONFLICT (operator_id) DO UPDATE
         SET days = EXCLUDED.days, updated_by = EXCLUDED.updated_by, updated_at = clock_timestamp()`,
      [operatorId, days, actor.userId],
    );
    await this.audit.record(client, {
      ...audit,
      operatorId: null,
      action: 'ROYALTY_CONTEST_DELAY_SET',
      objectType: 'royalty_contest_delay',
      objectId: operatorId,
      before: { days: previous[0]?.days ?? null },
      after: { days },
    });
    return delayDto(operatorId, days);
  }
}

/** Sans ligne : 15 jours, provisoire, à confirmer par le porteur du projet (ADR-328). */
function delayDto(operatorId: string, days: number | null) {
  return days === null
    ? {
        operator_id: operatorId,
        days: DEFAULT_CONTEST_DAYS,
        provisional: true,
        confirm_by: 'porteur du projet',
      }
    : { operator_id: operatorId, days, provisional: false, confirm_by: null };
}
