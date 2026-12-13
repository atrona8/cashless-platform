// Statistiques du public d'un événement (mission K, WP08 ; interfaces.md §1.3, E7 ; FR-011, FR-012,
// ADR-355). La grille vient de `event_audience_stats` (SECURITY INVOKER, RLS du prestataire) : 18
// cases, une case de 1 à 4 masquée par la base. Ce service ne calcule jamais de total ni de marge
// et ne recompte rien : il relaie les cases.
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import { assertOrganizerScope, type TenantActor } from '../../organization/tenant/tenant-access';

export const MIN_CELL_SIZE = 5;

export interface AudienceCell {
  age_band: string;
  sex: string;
  count: number | null;
  masked: boolean;
}

export interface AudienceStatsDto {
  event_id: string;
  age_reference_date: string;
  min_cell_size: number;
  cells: AudienceCell[];
}

@Injectable()
export class AudienceStatsService {
  async read(client: TxClient, actor: TenantActor, eventId: string): Promise<AudienceStatsDto> {
    // Événement du prestataire sous RLS (404 sinon), puis portée de l'organisateur (403 pour un
    // autre).
    const event = await client.query<{ organizer_id: string; ref: string }>(
      `SELECT organizer_id,
              to_char(coalesce((starts_at AT TIME ZONE 'UTC')::date, current_date), 'YYYY-MM-DD')
                AS ref
         FROM event WHERE id = $1 AND operator_id = $2`,
      [eventId, actor.operatorId],
    );
    const row = event.rows[0];
    if (!row) throw new ProblemException('NOT_FOUND');
    assertOrganizerScope(actor, row.organizer_id);
    const { rows } = await client.query<AudienceCell>(
      'SELECT age_band, sex, count, masked FROM event_audience_stats($1)',
      [eventId],
    );
    if (rows.length === 0) throw new ProblemException('NOT_FOUND');
    return {
      event_id: eventId,
      age_reference_date: row.ref,
      min_cell_size: MIN_CELL_SIZE,
      // Une case masquée n'a jamais de nombre, même si la base en rendait un.
      cells: rows.map((c) => ({
        age_band: c.age_band,
        sex: c.sex,
        count: c.masked ? null : c.count,
        masked: c.masked,
      })),
    };
  }
}
