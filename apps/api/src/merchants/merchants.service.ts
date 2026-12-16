// Lectures du commerçant (mission 14m, WP08 ; `listMerchantPayouts`, MCH-07, ADR-338 ; les administrateurs : `merchant-admins.service.ts`).
// Deux barrières, comme `listMerchantEvents` : le `merchant_id` du chemin est recoupé avec les rattachements
// `MERCHANT_ADMIN` de la personne (hors portée, inconnu ou d'un autre prestataire : le même 404 neutre, avant toute
// requête), puis la transaction passe par la RLS du prestataire et la requête nomme le prestataire.
// Colonnes listées, jamais `SELECT *` : un versement ne rend ni IBAN, ni numéro de mobile, ni auteur, ni lot, ni motif
// d'échec.
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { notFound, type PageRequest } from '../organization/platform/platform.dto';
import { scopesHeld, type TenantActor } from '../organization/tenant/tenant-access';

export interface MerchantPayoutRow {
  payout_id: string;
  event_id: string;
  event_name: string;
  amount: string;
  currency: string;
  status: string;
  method: string;
  initiated_at: Date;
  confirmed_at: Date | null;
}

export function merchantPayoutDto(row: MerchantPayoutRow) {
  const amount = Number(row.amount);
  if (!Number.isSafeInteger(amount)) throw new ProblemException('INTERNAL_ERROR');
  return {
    payout_id: row.payout_id,
    event_id: row.event_id,
    event_name: row.event_name,
    amount,
    currency: row.currency,
    status: row.status,
    method: row.method,
    initiated_at: row.initiated_at.toISOString(),
    confirmed_at: row.confirmed_at ? row.confirmed_at.toISOString() : null,
  };
}

@Injectable()
export class MerchantsService {
  /** Commerçant de la portée de la personne ; `404` sinon (avant toute requête). */
  assertInScope(actor: TenantActor, merchantId: string): void {
    if (!scopesHeld(actor.principal, 'MERCHANT_ADMIN', 'MERCHANT').includes(merchantId))
      throw notFound();
  }

  /** `limit + 1` versements dont le commerçant est bénéficiaire, du plus récent au plus ancien. */
  async payouts(
    client: TxClient,
    actor: TenantActor,
    merchantId: string,
    page: PageRequest,
  ): Promise<MerchantPayoutRow[]> {
    this.assertInScope(actor, merchantId);
    const { rows } = await client.query<MerchantPayoutRow>(
      `SELECT po.id AS payout_id, e.id AS event_id, e.name AS event_name, po.amount::text AS amount,
              trim(l.currency) AS currency, po.status, po.method, po.initiated_at, po.confirmed_at
         FROM payout po
         JOIN ledger l ON l.id = po.ledger_id AND l.scope_type = 'EVENT'
         JOIN event e ON e.id = l.scope_id AND e.operator_id = po.operator_id
        WHERE po.beneficiary_id = $1 AND po.operator_id = $2
        ORDER BY po.initiated_at DESC, po.id DESC
        OFFSET $3 LIMIT $4`,
      [merchantId, actor.operatorId, page.offset, page.limit + 1],
    );
    return rows;
  }
}
