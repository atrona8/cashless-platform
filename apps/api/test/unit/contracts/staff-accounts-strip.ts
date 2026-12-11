// Aide des tests de contrat figés avant les ajouts hors mission des 10 et 11/12/2026 : retire du contrat courant les seuls
// ajouts de `createStaffAccount` (chemin `/operators/{operator_id}/staff-accounts`, ADR-346) et de `storePspSecret`
// (chemin `/organizers/{organizer_id}/psp-secrets`, ADR-348), leurs opérations et leurs deux schémas chacun. Ce n'est pas une suite de tests. Chaque ajout retiré doit exister : s'il manque, l'aide
// lève une erreur. Ajout le plus récent : appliqué avant `withoutMissionW`.
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

export const STAFF_ACCOUNTS_PATHS = [
  '/operators/{operator_id}/staff-accounts',
  '/organizers/{organizer_id}/psp-secrets',
] as const;
export const STAFF_ACCOUNTS_OPERATIONS = ['createStaffAccount', 'storePspSecret'] as const;
export const STAFF_ACCOUNTS_SCHEMAS = [
  'StaffAccountCreate',
  'StaffAccountCreated',
  'PspSecretCreate',
  'PspSecretStored',
] as const;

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
