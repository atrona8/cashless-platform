// Cas de la matrice x-roles : versements et rapprochements (mission routes-backoffice, WP10 ; interfaces.md §3,
// research D3). Les demandes de remboursement et les réclamations tardives en sont retirées (mission B, ADR-302).
import type { XRolesCase, XRolesFixture } from './registry';

// Un versement du prestataire A, posé en base (triggers coupés) : `confirmPayout` refuse à la
// plateforme (403) un versement sans prestataire et donne `404` à l'administrateur du prestataire
// sur un versement inconnu ; les rôles se jouent donc sur un versement réel.
let payoutId: string | undefined;
async function ownPayout(fx: XRolesFixture): Promise<string> {
  payoutId ??= await fx.owner(async (db) => {
    await db.query('BEGIN');
    await db.query("SET LOCAL session_replication_role = 'replica'");
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO payout (operator_id, ledger_id, beneficiary_id, amount, method, status,
                           initiated_by, origin_account_id, due_date, prepared_at,
                           prepared_by_system, dating_closed_day_ids)
       SELECT l.operator_id, l.id, l.operator_id, 1, 'BANK_TRANSFER', 'PREPARED',
              payout_system_actor(), a.id, current_date, clock_timestamp(), true, '{}'
         FROM ledger l JOIN account a ON a.ledger_id = l.id
        WHERE l.id = $1 LIMIT 1
       RETURNING id`,
      [fx.ids.ledger_id],
    );
    await db.query('COMMIT');
    return rows[0]!.id;
  });
  return payoutId;
}

export const cases: XRolesCase[] = [
  { operationId: 'listPayoutEntitlements' },
  { operationId: 'requestPayoutBatch' },
  { operationId: 'listPayouts' },
  { operationId: 'exportPayoutBatch' },
  {
    operationId: 'confirmPayout',
    prepare: async (fx) => ({
      method: 'POST',
      path: `/payouts/${await ownPayout(fx)}/confirm`,
      body: {},
    }),
  },
  { operationId: 'importAccountStatement' },
  { operationId: 'listStatementLines' },
  { operationId: 'matchStatementLine' },
  { operationId: 'getLedgerReconciliation' },
  // Mission J (WP07) ; ADR-413 : `PLATFORM_ADMIN` lit aussi le justificatif.
  { operationId: 'getOperatorPayoutJustification' },
];
