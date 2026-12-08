// Cas d'isolement des deux lectures du prestataire (WP03) : l'`OPERATOR_ADMIN` de B vise le prestataire de A.
import { OPERATOR_CONSOLE_OPERATIONS, type BackofficeIsolationCase } from './registry';

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'getOperatorDashboard',
    method: 'GET',
    path: (fx) => `/operators/${fx.w.ops.a}/dashboard`,
  },
  {
    operationId: 'getOperatorAppLedger',
    method: 'GET',
    path: (fx) => `/operators/${fx.w.ops.a}/app-ledger`,
  },
];

// Garde : les deux opérations lues ici appartiennent bien à la liste figée.
for (const c of cases)
  if (!OPERATOR_CONSOLE_OPERATIONS.includes(c.operationId))
    throw new Error(`${c.operationId} : hors de la liste des opérations de la console`);
