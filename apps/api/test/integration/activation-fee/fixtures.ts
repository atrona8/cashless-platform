// Aide des suites des frais d'activation (AL WP20, ADR-441) : règle de frais, lectures de ce qui a
// été pris et de la marque du rattachement.
import { withOwner } from '../../support/db';
import { ownerRows } from '../../support/media-fixtures';

/** Ouvre la règle de frais d'activation de l'événement (remplace la précédente). */
export async function setActivationFee(
  operatorId: string,
  eventId: string,
  amount: number | null,
): Promise<void> {
  await withOwner(async (db) => {
    // Jeu d'essai seulement : les anciennes règles sont vidées de toute période (gardes coupées).
    await db.query('SET session_replication_role = replica');
    await db.query(
      `UPDATE fee_rule SET valid_to = valid_from
        WHERE scope_type = 'EVENT' AND scope_id = $1`,
      [eventId],
    );
    await db.query('SET session_replication_role = origin');
    if (amount !== null)
      await db.query(
        `INSERT INTO fee_rule (operator_id, scope_type, scope_id, payer_purpose,
                               beneficiary_purpose, basis, fixed_amount, trigger, valid_from, version)
         VALUES ($1, 'EVENT', $2, 'WALLET_PAID', 'ORG_FFEST', 'PER_MEDIA', $3, 'REALTIME',
                 now() - interval '1 day',
                 1 + (SELECT coalesce(max(version), 0) FROM fee_rule WHERE scope_id = $2))`,
        [operatorId, eventId, amount],
      );
  });
}

/** Écritures de frais et de caution d'un bracelet, dans l'ordre : `type:montant payé`. */
export async function takenOn(mediaId: string): Promise<string[]> {
  const rows = await ownerRows<{ type: string; amount: string }>(
    `SELECT t.type, p.amount::text AS amount
       FROM journal_transaction t
       JOIN posting p ON p.transaction_id = t.id
       JOIN account a ON a.id = p.account_id AND a.purpose = 'WALLET_PAID'
      WHERE t.type IN ('ACTIVATION_FEE', 'DEPOSIT_TAKEN')
        AND t.idempotency_key ~ ('^(activation-fee|deposit):' || $1::text || ':')
      ORDER BY t.type`,
    [mediaId],
  );
  return rows.map((row) => `${row.type}:${row.amount}`);
}

export async function mediaState(
  mediaId: string,
): Promise<{ deposit_status: string; pending: number }> {
  const [row] = await ownerRows<{ deposit_status: string; pending: number }>(
    `SELECT m.deposit_status,
            (SELECT count(*)::int FROM media_assignment a WHERE a.media_id = m.id
                AND a.released_at IS NULL AND a.activation_settled_at IS NULL) AS pending
       FROM media m WHERE m.id = $1`,
    [mediaId],
  );
  return row!;
}
