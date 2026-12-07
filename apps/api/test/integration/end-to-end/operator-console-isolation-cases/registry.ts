// Registre des cas du balayage d'isolement de la console du prestataire (mission 14f, WP03 ; interfaces.md §3).
// Même mécanique que `backoffice-isolation-cases/registry.ts` (un fichier `<lot>.cases.ts` par lot, deux cas pour une
// même opération : échec) ; ici, la liste figée est celle des 5 opérations ajoutées au contrat par la 14f.
import {
  loadCases as loadCasesFrom,
  type BackofficeFixture,
  type BackofficeIsolationCase,
  type LoadedCases,
} from '../backoffice-isolation-cases/registry';

export type { BackofficeFixture, BackofficeIsolationCase, LoadedCases };

/** Liste FIGÉE des 5 opérations de la 14f (WP01) ; WP03 sert les deux lectures, WP04 et WP05 les trois autres. */
export const OPERATOR_CONSOLE_OPERATIONS: readonly string[] = [
  'getOperatorDashboard',
  'getOperatorAppLedger',
  'getOperatorEmailSettings',
  'setOperatorEmailSettings',
  'sendOperatorTestEmail',
];

/** Cas de tous les fichiers de ce dossier, par `operationId`. */
export const loadCases = (): LoadedCases => loadCasesFrom(__dirname);
