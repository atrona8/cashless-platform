// Calendrier des jours fermés par pays (mission 14i, WP05 ; research R-09). Table de la plateforme, sans tenant :
// toutes les opérations passent par la transaction du rôle de la plateforme (PLATFORM_ADMIN seul). Aucun effet sur
// les versements. Requêtes paramétrées ; l'audit est écrit dans la chaîne de la plateforme (`operatorId: null`).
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
}

// `on_date` rendu en texte par le SQL (jamais de conversion de fuseau sur une date).
const COLUMNS = `id, country_code, kind, weekday, month_day, to_char(on_date, 'YYYY-MM-DD') AS on_date, label, created_at`;

const dto = (row: ClosedDayRow): ClosedDayDto => ({
  closed_day_id: row.id,
  country_code: row.country_code,
  kind: row.kind,
  weekday: row.weekday,
  month_day: row.month_day,
  on_date: row.on_date,
  label: row.label,
  created_at: row.created_at.toISOString(),
});

@Injectable()
export class ClosedDaysService {
  constructor(private readonly audit: AuditService) {}

  /** Jours de semaine et jours fixes du pays, et dates de l'année demandée seulement. */
  async list(client: TxClient, country: string, year: number) {
    const { rows } = await client.query<ClosedDayRow>(
      `SELECT ${COLUMNS} FROM closed_day
        WHERE country_code = $1
          AND (kind <> 'DATED' OR (on_date >= make_date($2, 1, 1) AND on_date <= make_date($2, 12, 31)))
        ORDER BY CASE kind WHEN 'WEEKLY' THEN 1 WHEN 'FIXED' THEN 2 ELSE 3 END,
                 weekday, month_day, on_date, id`,
      [country, year],
    );
    return {
      data: rows.map(dto),
      missing_dated_for_year: !rows.some((row) => row.kind === 'DATED'),
    };
  }

  async add(
    client: TxClient,
    input: ClosedDayInput,
    userId: string,
    actor: AuditContext,
  ): Promise<ClosedDayDto> {
    // Doublon (index uniques partiels) : aucune ligne rendue, jamais une erreur SQL qui abîmerait la transaction.
    const { rows } = await client.query<ClosedDayRow>(
      `INSERT INTO closed_day (country_code, kind, weekday, month_day, on_date, label, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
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
      operatorId: null,
      action: 'CLOSED_DAY_ADDED',
      objectType: 'closed_day',
      objectId: created.closed_day_id,
      after: created,
    });
    return created;
  }

  async remove(client: TxClient, id: string, actor: AuditContext): Promise<void> {
    const { rows } = await client.query<ClosedDayRow>(
      `DELETE FROM closed_day WHERE id = $1 RETURNING ${COLUMNS}`,
      [id],
    );
    const row = rows[0];
    if (!row) throw new ProblemException('NOT_FOUND');
    await this.audit.record(client, {
      ...actor,
      operatorId: null,
      action: 'CLOSED_DAY_REMOVED',
      objectType: 'closed_day',
      objectId: id,
      before: dto(row),
    });
  }
}
