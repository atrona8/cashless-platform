// Cas de la matrice x-roles : `listBlockedAppWallets` (14m, WP04 ; OPE-14). Rôle déclaré : OPERATOR_ADMIN seul ;
// `requestWalletUnblock` (rôle modifié, OPERATOR_ADMIN) est jouée par `approvals.cases.ts`.
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [{ operationId: 'listBlockedAppWallets' }];
