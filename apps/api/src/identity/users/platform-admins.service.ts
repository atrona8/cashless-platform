// Liste et retrait des administrateurs de la plateforme (mission 14k, WP03 ; contrat `listPlatformAdmins`,
// `revokePlatformAdmin` ; ADR-330). Transaction de plateforme. La liste se lit par les politiques nominatives du
// rôle de la plateforme (aucune ligne d'un prestataire). Le retrait passe par `revoke_platform_admin` (migration
// 0115) : verrou, refus sur soi et sur le dernier, écriture et audit dans la même transaction. L'API ne reçoit
// jamais le verrou : elle traduit seulement les codes de la fonction.
// A FAIRE RELIRE PAR UNE PERSONNE (droits d'administration de la plateforme).
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../../db/tenant-tx';
import { isSqlError } from '../../errors/sqlstate-map';
import { ProblemException } from '../../errors/problem';
import type { AuditContext } from '../../audit/audit.service';
import {
  pageOf,
  pageRequest,
  unprocessable,
  type Page,
} from '../../organization/platform/platform.dto';

export interface PlatformAdminDto {
  assignment_id: string;
  user_id: string;
  display_name: string;
  email: string | null;
  granted_at: string;
  granted_by: string | null;
  revoked_at?: string | null;
}

interface Row {
  assignment_id: string;
  user_id: string;
  display_name: string;
  email: string | null;
  granted_at: Date;
  granted_by: string | null;
}

const toDto = (row: Row): PlatformAdminDto => ({
  assignment_id: row.assignment_id,
  user_id: row.user_id,
  display_name: row.display_name,
  email: row.email,
  granted_at: row.granted_at.toISOString(),
  granted_by: row.granted_by,
});

@Injectable()
export class PlatformAdminsService {
  /** Attributions actives, de la plus récente à la plus ancienne (contrat). Curseur invalide : 422. */
  async list(
    client: TxClient,
    cursor: string | undefined,
    limit: string | undefined,
  ): Promise<Page<PlatformAdminDto>> {
    let page;
    try {
      page = pageRequest(cursor, limit);
    } catch (error) {
      if (error instanceof ProblemException) throw unprocessable(error.message);
      throw error;
    }
    const { rows } = await client.query<Row>(
      `SELECT ra.id AS assignment_id, ra.user_id, u.display_name, u.email, ra.granted_at, ra.granted_by
         FROM role_assignment ra JOIN app_user u ON u.id = ra.user_id
        WHERE ra.role = 'PLATFORM_ADMIN' AND ra.scope_type = 'PLATFORM' AND ra.revoked_at IS NULL
        ORDER BY ra.granted_at DESC, ra.id DESC
        OFFSET $1 LIMIT $2`,
      [page.offset, page.limit + 1],
    );
    return pageOf(rows, page, toDto);
  }

  async revoke(
    client: TxClient,
    actorId: string,
    assignmentId: string,
    audit: AuditContext,
  ): Promise<PlatformAdminDto> {
    try {
      const { rows } = await client.query<{ admin: PlatformAdminDto }>(
        'SELECT revoke_platform_admin($1, $2, $3, $4) AS admin',
        [actorId, assignmentId, audit.origin, audit.requestId],
      );
      return rows[0]!.admin;
    } catch (error) {
      const code = isSqlError(error) ? error.code : undefined;
      if (code === 'CL001' || code === 'CL071' || code === 'CL072')
        throw new ProblemException('FORBIDDEN', { detail: refusal[code] });
      if (code === 'CL073')
        throw new ProblemException('CONFLICT_STATE', {
          status: 409,
          detail: 'Attribution déjà retirée.',
        });
      if (code === 'CL074') throw new ProblemException('NOT_FOUND');
      throw error;
    }
  }
}

const refusal: Record<string, string> = {
  CL001: 'Retrait réservé à un administrateur de la plateforme.',
  CL071: 'Retrait de sa propre attribution interdit.',
  CL072: 'Dernier administrateur de la plateforme : retrait interdit.',
};
