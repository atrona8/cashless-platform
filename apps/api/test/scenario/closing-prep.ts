// Préparation de la clôture pour les rejeux du scénario par le moteur (`replay.spec.ts`,
// `api-config-replay.spec.ts`) : les passages de statut exigent des conditions réelles (aucune
// session de caisse ouverte vers RECONCILING, comptes PSP rapprochés vers SETTLING, étapes de
// clôture faites vers CLOSED). Chaque étape est enregistrée par `record_closing_step` juste après
// son écriture, dans l'ordre du scénario, qui est l'ordre de clôture (ADR-309) : la base refuserait
// tout autre ordre.
import type { TenantTx } from '../../src/db/tenant-tx';
import type { EventStatus } from '../../src/ledger/status-matrix';
import { withOwner } from '../support/db';
import type { ScenarioFixture } from './fixture';

/** Étape de clôture enregistrée après la transaction n° du scénario. */
const STEP_AFTER: Record<number, string> = {
  30: 'BREAKAGE',
  31: 'DEPOSIT_FORFEIT',
  32: 'PROMO_EXPIRY',
  33: 'PITCH_FEES',
  34: 'OPERATOR_FEE',
  35: 'PLATFORM_FEE',
};

export function closingPrep(fx: ScenarioFixture, tx: TenantTx) {
  const operator = fx.parties.OPE;
  return {
    /** À appeler avant un passage de statut (mission 6 : sessions fermées ; relevés PSP en accord). */
    async beforeStatus(status: EventStatus): Promise<void> {
      if (status === 'RECONCILING')
        await withOwner(async (db) => {
          await db.query('ALTER TABLE cash_session DISABLE TRIGGER USER');
          try {
            await db.query(
              `UPDATE cash_session SET status = 'CLOSED', closed_at = now(), counted_amount = 0, expected_amount = 0,
                      closed_by = opened_by,
                      close_tx_id = (SELECT id FROM journal_transaction WHERE ledger_id = $1 AND type = 'CASH_CLOSE' LIMIT 1)
                WHERE event_id = $2`,
              [fx.ledgerId, fx.eventId],
            );
          } finally {
            await db.query('ALTER TABLE cash_session ENABLE TRIGGER USER');
          }
        });
      if (status === 'SETTLING')
        await withOwner((db) =>
          db.query(
            `INSERT INTO statement_import (operator_id, ledger_id, account_id, source, file_sha256, statement_date,
                                          closing_balance, currency, imported_by, lines_created, lines_existing, lines_matched)
             SELECT $1, $2, a.id, 'test', md5(a.id::text) || md5(a.code),
                    -- Relevé postérieur à la dernière opération : le scénario a des dates fixes (décembre 2026).
                    greatest(current_date + 1, (SELECT max(t.occurred_at)::date + 1
                                                  FROM journal_transaction t WHERE t.ledger_id = $2)),
                    (SELECT coalesce(sum(p.amount), 0) FROM posting p WHERE p.account_id = a.id), 'XOF', $3, 0, 0, 0
               FROM account a WHERE a.ledger_id = $2 AND a.code LIKE 'A-PSP-%'
                 AND EXISTS (SELECT 1 FROM posting p WHERE p.account_id = a.id)`,
            [operator, fx.ledgerId, fx.users.author],
          ),
        );
    },
    /** À appeler après l'écriture de la transaction n° `no` : enregistre son étape de clôture. */
    async afterStep(no: number, transactionId: string): Promise<void> {
      const step = STEP_AFTER[no];
      if (!step) return;
      await tx.run(operator, (client) =>
        client.query('SELECT record_closing_step($1, $2, $3, $4::uuid[], $5::jsonb, $6)', [
          fx.eventId,
          step,
          'DONE',
          [transactionId],
          '{}',
          fx.users.author,
        ]),
      );
    },
  };
}
