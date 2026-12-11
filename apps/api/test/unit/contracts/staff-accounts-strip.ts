// Aide des tests de contrat figés avant la création des comptes du personnel : retire du contrat courant les seuls ajouts
// de `createStaffAccount` (le chemin `/operators/{operator_id}/staff-accounts`, son opération et deux schémas, décision du
// porteur du 10/12/2026, ADR-346). Ce n'est pas une suite de tests. Chaque ajout retiré doit exister : s'il manque, l'aide
// lève une erreur. Ajout le plus récent : appliqué avant `withoutMissionW`.
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

export const STAFF_ACCOUNTS_PATHS = ['/operators/{operator_id}/staff-accounts'] as const;
export const STAFF_ACCOUNTS_OPERATIONS = ['createStaffAccount'] as const;
export const STAFF_ACCOUNTS_SCHEMAS = ['StaffAccountCreate', 'StaffAccountCreated'] as const;

export function withoutStaffAccounts(spec: Obj): Obj {
  const copy = structuredClone(spec);
  const paths = copy.paths as Obj;
  const found: string[] = [];
  for (const path of STAFF_ACCOUNTS_PATHS) {
    if (!(path in paths)) throw new Error(`withoutStaffAccounts : chemin ${path} introuvable`);
    for (const op of Object.values(paths[path] as Obj)) {
      const id = (op as Obj | null)?.operationId;
      if (typeof id === 'string') found.push(id);
    }
    delete paths[path];
  }
  if (found.sort().join() !== [...STAFF_ACCOUNTS_OPERATIONS].sort().join())
    throw new Error('withoutStaffAccounts : opérations retirées différentes de la liste');
  const schemas = (copy.components as Obj).schemas as Obj;
  for (const name of STAFF_ACCOUNTS_SCHEMAS) {
    if (!(name in schemas)) throw new Error(`withoutStaffAccounts : schéma ${name} introuvable`);
    delete schemas[name];
  }
  return copy;
}
