// Solde du compte d'attente d'un événement (mission 14m, WP08 ; `getEventSuspenseBalance`, ORG-15, ADR-338).
// Somme des soldes des comptes `S-ATTENTE` du grand livre de l'événement, lue sous la RLS du prestataire. Lecture
// seule : rien n'est écrit ni au grand livre ni au journal. Le compte d'attente est de nature débitrice : le solde
// rendu est `débits - crédits` (positif = montant resté en attente).
// Portée : OPERATOR_ADMIN du prestataire = tout événement ; ORGANIZER_ADMIN = événements d'un organisateur qu'il
// administre ; sinon (événement inconnu, d'un autre organisateur ou d'un autre prestataire) : 404 neutre.
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { notFound } from '../organization/platform/platform.dto';
import { scopesHeld, type TenantActor } from '../organization/tenant/tenant-access';

export const SUSPENSE_ACCOUNT_CODE = 'S-ATTENTE';

@Injectable()
export class SuspenseBalanceService {
  async balance(client: TxClient, actor: TenantActor, eventId: string) {
    const { rows: events } = await client.query<{ id: string; organizer_id: string }>(
      'SELECT id, organizer_id FROM event WHERE id = $1 AND operator_id = $2',
      [eventId, actor.operatorId],
    );
    const event = events[0];
    if (!event) throw notFound();
    if (
      actor.role === 'ORGANIZER_ADMIN' &&
      !scopesHeld(actor.principal, 'ORGANIZER_ADMIN', 'ORGANIZER').includes(event.organizer_id)
    )
      throw notFound();
    const { rows } = await client.query<{
      ledger_id: string;
      currency: string;
      balance: string;
      as_of: Date;
    }>(
      `SELECT l.id AS ledger_id, trim(l.currency) AS currency,
              coalesce(sum(ab.balance), 0)::text AS balance, clock_timestamp() AS as_of
         FROM ledger l
         LEFT JOIN account a ON a.ledger_id = l.id AND a.code = $2
         LEFT JOIN account_balance ab ON ab.account_id = a.id
        WHERE l.scope_type = 'EVENT' AND l.scope_id = $1 AND l.operator_id = $3
        GROUP BY l.id, l.currency
        ORDER BY l.id LIMIT 1`,
      [event.id, SUSPENSE_ACCOUNT_CODE, actor.operatorId],
    );
    const row = rows[0];
    if (!row) throw notFound(); // événement sans grand livre : rien à lire
    const balance = Number(row.balance);
    if (!Number.isSafeInteger(balance)) throw new ProblemException('INTERNAL_ERROR');
    return {
      event_id: event.id,
      ledger_id: row.ledger_id,
      currency: row.currency,
      account_code: SUSPENSE_ACCOUNT_CODE,
      balance,
      is_zero: balance === 0,
      as_of: row.as_of.toISOString(),
    };
  }
}
