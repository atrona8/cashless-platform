// Événements d'un commerçant (mission 14h, WP02 ; `listMerchantEvents`, FR-001, NFR-001). Les événements où le
// commerçant a une participation : toute ligne de `merchant_participation` compte (la table n'a pas de statut ;
// une participation qui existe est une participation). Deux barrières : le prestataire est nommé dans la requête
// ET la transaction passe par la RLS du prestataire. Le `merchant_id` du chemin est toujours recoupé avec les
// rattachements `MERCHANT_ADMIN` de la personne : hors portée, inconnu ou d'un autre prestataire, c'est le même 404.
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../../db/tenant-tx';
import { notFound, type PageRequest } from '../../organization/platform/platform.dto';
import { scopesHeld, type TenantActor } from '../../organization/tenant/tenant-access';

export interface MerchantEventRow {
  event_id: string;
  participation_id: string;
  name: string;
  status: string;
  starts_at: Date | null;
  ends_at: Date | null;
  timezone: string | null;
}

export const merchantEventDto = (row: MerchantEventRow) => ({
  event_id: row.event_id,
  participation_id: row.participation_id,
  name: row.name,
  status: row.status,
  starts_at: row.starts_at ? row.starts_at.toISOString() : null,
  ends_at: row.ends_at ? row.ends_at.toISOString() : null,
  timezone: row.timezone,
});

@Injectable()
export class MerchantEventsService {
  /** Commerçant de la portée de la personne ; `404` sinon (avant toute requête). */
  assertInScope(actor: TenantActor, merchantId: string): void {
    if (!scopesHeld(actor.principal, 'MERCHANT_ADMIN', 'MERCHANT').includes(merchantId))
      throw notFound();
  }

  /** `limit + 1` lignes à partir de `offset`, tri `(starts_at desc nulls last, event_id)`. */
  async list(
    client: TxClient,
    actor: TenantActor,
    merchantId: string,
    status: string | null,
    page: PageRequest,
  ): Promise<MerchantEventRow[]> {
    this.assertInScope(actor, merchantId);
    const { rows } = await client.query<MerchantEventRow>(
      `SELECT e.id AS event_id, p.id AS participation_id, e.name, e.status::text AS status,
              e.starts_at, e.ends_at, e.timezone
         FROM merchant_participation p
         JOIN event e ON e.id = p.event_id AND e.operator_id = p.operator_id
        WHERE p.merchant_id = $1 AND p.operator_id = $2 AND e.operator_id = $2
          AND ($3::text IS NULL OR e.status::text = $3)
        ORDER BY e.starts_at DESC NULLS LAST, e.id
        OFFSET $4 LIMIT $5`,
      [merchantId, actor.operatorId, status, page.offset, page.limit + 1],
    );
    return rows;
  }
}
