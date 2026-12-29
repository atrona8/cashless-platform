// Écritures manuelles de MONTAGE (amorçage d'un solde, scénario de référence). La base refuse tout
// `ADJUSTMENT` ou `ANOMALY_RESOLUTION` sans sa résolution (0154, ADR-433 ; bornes éprouvées par
// `anomaly-resolution.spec.ts` et `tests_al_anomaly_resolution.sql`). Ici la garde est désarmée par
// le propriétaire DANS la transaction d'écriture puis réarmée avant sa validation : aucune autre
// session ne la voit désarmée.
import type { Client } from 'pg';
import type { TenantTx } from '../../src/db/tenant-tx';
import { markTransaction } from '../../src/db/tx-scope';
import type { EngineResult, LedgerEngineService } from '../../src/ledger/ledger-engine.service';
import type { LedgerCommand } from '../../src/ledger/types';
import { withOwner } from './db';

export const MANUAL_GUARD_OFF =
  'ALTER TABLE journal_transaction DISABLE TRIGGER manual_transaction_guard';
export const MANUAL_GUARD_ON =
  'ALTER TABLE journal_transaction ENABLE TRIGGER manual_transaction_guard';

/** `fn` dans une transaction du propriétaire, garde désarmée ; un échec annule tout. */
export function withoutManualGuard<T>(
  operatorId: string,
  fn: (db: Client) => Promise<T>,
): Promise<T> {
  return withOwner(async (db) => {
    await db.query('BEGIN');
    await db.query("SELECT set_config('app.operator_id', $1, true)", [operatorId]);
    await db.query(MANUAL_GUARD_OFF);
    const result = await markTransaction(() => fn(db));
    await db.query(MANUAL_GUARD_ON);
    await db.query('COMMIT');
    return result;
  });
}

/** Commande d'un scénario : par l'application, sauf une écriture manuelle (montage ci-dessus). */
export function executeScenarioCommand(
  engine: LedgerEngineService,
  tx: TenantTx,
  operatorId: string,
  command: LedgerCommand,
): Promise<EngineResult> {
  if (command.type === 'ADJUSTMENT' || command.type === 'ANOMALY_RESOLUTION')
    return withoutManualGuard(operatorId, async (db) => {
      // L'écriture elle-même passe sous le rôle applicatif, avec ses droits et son cloisonnement.
      await db.query('SET LOCAL ROLE cashless_app');
      const written = await engine.execute(db, command);
      await db.query('RESET ROLE');
      return written;
    });
  return tx.run(operatorId, (client) => engine.execute(client, command));
}
