// Cas de la matrice x-roles : versements et rapprochements (mission routes-backoffice, WP10 ; interfaces.md §3,
// research D3). Les demandes de remboursement et les réclamations tardives en sont retirées (mission B, ADR-302).
import type { XRolesCase } from './registry';

// Le monde de la matrice est un grand livre `LEGACY`, où la plateforme reste refusée (403) par choix (ADR-413). Son
// droit en modèle `PLATFORM`, et ce refus, sont prouvés par `payouts/payout-schedule.spec.ts`.
const LEGACY_ONLY = (operationId: string): XRolesCase => ({
  operationId,
  conditionalRoles: ['PLATFORM_ADMIN'],
  note: 'PLATFORM_ADMIN admis en modèle PLATFORM seulement ; le monde de la matrice est LEGACY.',
});

export const cases: XRolesCase[] = [
  { operationId: 'listPayoutEntitlements' },
  { operationId: 'requestPayoutBatch' },
  LEGACY_ONLY('listPayouts'),
  { operationId: 'exportPayoutBatch' },
  LEGACY_ONLY('confirmPayout'),
  { operationId: 'importAccountStatement' },
  { operationId: 'listStatementLines' },
  { operationId: 'matchStatementLine' },
  { operationId: 'getLedgerReconciliation' },
  // Mission J (WP07) ; ADR-413 : `PLATFORM_ADMIN` lit le justificatif d'un versement `PLATFORM`.
  LEGACY_ONLY('getOperatorPayoutJustification'),
];
