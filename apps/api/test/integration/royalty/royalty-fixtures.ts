// Amorçage de la redevance pour les tests (mission 14i, WP04) : un événement mené à CLOSED avec les écritures
// `PLATFORM_FEE` (PLT_REDEV, PLT_TAX) ; le déclencheur de la base fait naître la ligne. Le propriétaire de test
// suspend la garde de statut le temps du passage (la clôture complète est éprouvée par les tests de clôture).
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../support/db';
import { ownerRows, type MediaWorld } from '../../support/media-fixtures';

export async function closeEventWithRoyalty(
  w: MediaWorld,
  operator: string,
  organizer: string,
  redev: number,
  tax: number,
): Promise<{ eventId: string; eventName: string; lineId: string | null }> {
  const eventId = randomUUID();
  const eventName = `Événement ${eventId.slice(0, 8)}`;
  await withOwner(async (db) => {
    await db.query('BEGIN');
    try {
      await db.query(`SELECT set_config('app.operator_id', $1, true)`, [operator]);
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone, jurisdiction_id, funds_holder)
         SELECT $1, $2, $3, $4, 'XOF', 'Africa/Dakar', jurisdiction_id, 'ORGANIZER' FROM event WHERE id = $5`,
        [eventId, operator, organizer, eventName, w.ids.eventA],
      );
      const ledger = (await db.query<{ l: string }>('SELECT open_event_ledger($1) AS l', [eventId]))
        .rows[0]!.l;
      if (redev + tax > 0) {
        const tx = randomUUID();
        await db.query('SET LOCAL session_replication_role = replica');
        await db.query(
          `INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key, request_hash, occurred_at, source)
           VALUES ($1, $2, $3, $4, 'PLATFORM_FEE', $5, 'h', now(), 'BATCH')`,
          [tx, operator, ledger, eventId, `k-${tx}`],
        );
        for (const [line, purpose, amount] of [
          [1, 'PLT_REDEV', redev],
          [2, 'PLT_TAX', tax],
        ] as const)
          if (amount > 0)
            await db.query(
              `INSERT INTO posting (operator_id, ledger_id, transaction_id, line_no, account_id, amount)
               VALUES ($1, $2, $3, $4, (SELECT id FROM account WHERE ledger_id = $2 AND purpose = $5), $6)`,
              [operator, ledger, tx, line, purpose, -amount],
            );
        await db.query('SET LOCAL session_replication_role = DEFAULT');
      }
      await db.query('COMMIT');
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    }
    // Passage CLOSED dans sa propre transaction (événements différés de l'insertion) : seule la garde de statut est
    // suspendue (le déclencheur de la redevance doit jouer), et aucune autre session ne la voit désarmée.
    await db.query('BEGIN');
    try {
      await db.query('ALTER TABLE event DISABLE TRIGGER event_status_guard');
      await db.query(`UPDATE event SET status = 'CLOSED' WHERE id = $1`, [eventId]);
      await db.query('SET CONSTRAINTS ALL IMMEDIATE');
      await db.query('ALTER TABLE event ENABLE TRIGGER event_status_guard');
      await db.query('COMMIT');
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    }
  });
  const rows = await ownerRows<{ id: string }>('SELECT id FROM royalty_line WHERE event_id = $1', [
    eventId,
  ]);
  return { eventId, eventName, lineId: rows[0]?.id ?? null };
}

/**
 * Versement de la redevance confirmé à la plateforme pour l'événement de la ligne (ADR-413) : posé
 * par le propriétaire, triggers coupés, sans écriture au grand livre. Le parcours réel (lot, saisie,
 * validation) est prouvé dans `payouts/payout-schedule.spec.ts`. Rend l'identifiant du versement.
 */
export async function confirmedRoyaltyPayout(w: MediaWorld, lineId: string): Promise<string> {
  return withOwner(async (db) => {
    await db.query('BEGIN');
    await db.query("SET LOCAL session_replication_role = 'replica'");
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, method, status, msisdn,
                           external_ref, initiated_by, approved_by, initiated_tx_id, settled_tx_id,
                           settled_at, confirmed_by, confirmed_at)
       SELECT r.operator_id, l.id, l.funds_holder_id, r.amount_ttc, 'WAVE', 'CONFIRMED',
              '+221770000001', 'RED-TEST', $2, $3, gen_random_uuid(), gen_random_uuid(), now(),
              $4, now()
         FROM royalty_line r JOIN ledger l ON l.scope_type = 'EVENT' AND l.scope_id = r.event_id
        WHERE r.id = $1
       RETURNING id`,
      [lineId, w.operatorAdminA.userId, w.organizerAdminA.userId, w.platformAdmin.userId],
    );
    await db.query('COMMIT');
    return rows[0]!.id;
  });
}
