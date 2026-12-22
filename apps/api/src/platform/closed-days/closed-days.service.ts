// Calendrier des jours fermés (mission 14i, WP05 ; research R-09 ; ADR-413). Les jours du pays
// (`operator_id` nul) sont tenus par la plateforme ; chaque prestataire tient les siens et lit ceux
// du pays. `operatorId` désigne le propriétaire : la plateforme (null) n'écrit et ne lit que le
// pays, un prestataire n'écrit que les siens (la RLS l'impose aussi). Ils datent le versement
// unique ; un jour passé ou ayant daté un versement ne se retire pas (`CL100`). L'audit va dans la
// chaîne du propriétaire.
import { Injectable } from '@nestjs/common';
import { AuditService, type AuditContext } from '../../audit/audit.service';
import type { TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import type { ClosedDayInput } from './closed-days.dto';

interface ClosedDayRow {
  id: string;
  country_code: string;
  kind: 'WEEKLY' | 'FIXED' | 'DATED';
  weekday: number | null;
  month_day: string | null;
  on_date: string | null;
  label: string;
  created_at: Date;
  operator_id: string | null;
}

export interface ClosedDayDto {
  closed_day_id: string;
  country_code: string;
  kind: 'WEEKLY' | 'FIXED' | 'DATED';
  weekday: number | null;
  month_day: string | null;
  on_date: string | null;
  label: string;
  created_at: string;
  operator_id: string | null;
}

// `on_date` rendu en texte par le SQL (jamais de conversion de fuseau sur une date).
const COLUMNS = `id, country_code, kind, weekday, month_day,
  to_char(on_date, 'YYYY-MM-DD') AS on_date,
  label, created_at, operator_id`;

const dto = (row: ClosedDayRow): ClosedDayDto => ({
  closed_day_id: row.id,
  country_code: row.country_code,
  kind: row.kind,
  weekday: row.weekday,
  month_day: row.month_day,
  on_date: row.on_date,
  label: row.label,
  created_at: row.created_at.toISOString(),
  operator_id: row.operator_id,
});

@Injectable()
export class ClosedDaysService {
  constructor(private readonly audit: AuditService) {}

  /** Jours de semaine et jours fixes du pays, et dates de l'année demandée seulement. */
  async list(client: TxClient, country: string, year: number, operatorId: string | null) {
    const { rows } = await client.query<ClosedDayRow>(
      `SELECT ${COLUMNS} FROM closed_day
        WHERE country_code = $1
          AND (operator_id IS NULL OR operator_id = $3::uuid)
          AND (kind <> 'DATED' OR (on_date >= make_date($2, 1, 1) AND on_date <= make_date($2, 12, 31)))
        ORDER BY CASE kind WHEN 'WEEKLY' THEN 1 WHEN 'FIXED' THEN 2 ELSE 3 END,
                 weekday, month_day, on_date, id`,
      [country, year, operatorId],
    );
    return {
      data: rows.map(dto),
      // Les dates du PAYS seulement : une date propre à un prestataire ne les remplace pas.
      missing_dated_for_year: !rows.some((r) => r.kind === 'DATED' && r.operator_id === null),
    };
  }

  async add(
    client: TxClient,
    input: ClosedDayInput,
    userId: string,
    actor: AuditContext,
    operatorId: string | null,
  ): Promise<ClosedDayDto> {
    // Doublon (index uniques partiels) : aucune ligne rendue, jamais une erreur SQL qui abîmerait la transaction.
    const { rows } = await client.query<ClosedDayRow>(
      `INSERT INTO closed_day (country_code, kind, weekday, month_day, on_date, label, created_by,
                               operator_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT DO NOTHING
       RETURNING ${COLUMNS}`,
      [
        input.country_code,
        input.kind,
        input.weekday,
        input.month_day,
        input.on_date,
        input.label,
        userId,
        operatorId,
      ],
    );
    const row = rows[0];
    if (!row)
      throw new ProblemException('CONFLICT_STATE', {
        status: 409,
        detail: 'Ce jour est déjà fermé.',
      });
    const created = dto(row);
    await this.audit.record(client, {
      ...actor,
      operatorId,
      action: 'CLOSED_DAY_ADDED',
      objectType: 'closed_day',
      objectId: created.closed_day_id,
      after: created,
    });
    return created;
  }

  async remove(
    client: TxClient,
    id: string,
    actor: AuditContext,
    operatorId: string | null,
  ): Promise<void> {
    const { rows } = await client.query<ClosedDayRow>(
      `DELETE FROM closed_day WHERE id = $1 AND operator_id IS NOT DISTINCT FROM $2::uuid
       RETURNING ${COLUMNS}`,
      [id, operatorId],
    );
    const row = rows[0];
    if (!row) throw new ProblemException('NOT_FOUND');
    await this.audit.record(client, {
      ...actor,
      operatorId,
      action: 'CLOSED_DAY_REMOVED',
      objectType: 'closed_day',
      objectId: id,
      before: dto(row),
    });
  }
}
