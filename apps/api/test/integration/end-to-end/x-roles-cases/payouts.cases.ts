// Cas de la matrice x-roles : versements et rapprochements (mission routes-backoffice, WP10 ; interfaces.md §3,
// research D3). Les demandes de remboursement et les réclamations tardives en sont retirées (mission B, ADR-302).
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  { operationId: 'listPayoutEntitlements' },
  { operationId: 'requestPayoutBatch' },
  { operationId: 'listPayouts' },
  { operationId: 'exportPayoutBatch' },
  { operationId: 'confirmPayout' },
  { operationId: 'importAccountStatement' },
  { operationId: 'listStatementLines' },
  { operationId: 'matchStatementLine' },
  { operationId: 'getLedgerReconciliation' },
];
