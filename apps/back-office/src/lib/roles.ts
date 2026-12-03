import { OPERATION_ROLES, type OperationId } from '@/generated/operation-roles';

/**
 * Confort d'affichage seulement (NFR-002) : l'API juge. Intersection des rôles avec `x-roles`, sans portée.
 */
export function canCall(roles: ReadonlySet<string>, op: OperationId): boolean {
  return (OPERATION_ROLES[op] as readonly string[]).some((r) => roles.has(r));
}
