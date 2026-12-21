// Cas de la matrice x-roles : graphes d'un événement (mission 14o, ADR-409). `MERCHANT_ADMIN` : deux lectures sur quatre.
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  { operationId: 'getEventActivityChart' },
  { operationId: 'getEventRankingsChart' },
  { operationId: 'getEventTopupsChart' },
  { operationId: 'getEventFieldChart' },
];
