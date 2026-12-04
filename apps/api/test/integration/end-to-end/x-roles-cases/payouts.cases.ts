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
  {
    // Mission J (WP07).
    operationId: 'getOperatorPayoutJustification',
    conditionalRoles: ['PLATFORM_ADMIN'],
    note: 'PLATFORM_ADMIN est déclaré au contrat mais refusé (403) : `IdentityTenantContext` ne l’admet que sur `/operators/:operator_id/…`, comme sur les routes voisines de versement (ADR-315, OP-N237). Plus strict que le contrat, donc pas exigé admis ici.',
  },
];
