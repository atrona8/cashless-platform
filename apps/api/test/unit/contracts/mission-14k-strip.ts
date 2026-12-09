// Aide des tests de contrat figés avant la mission 14k : retire du contrat courant les seuls ajouts de la 14k
// (quatre opérations : administrateurs de la plateforme, identifications, dépôts en banque, décidées par le porteur
// le 09/12/2026, ADR-330) pour retrouver le contrat d'avant. Ce n'est pas une suite de tests. Chaque ajout retiré
// doit exister : s'il manque, l'aide lève une erreur. Les tests « aucun ajout » qui l'utilisent rendent donc la liste
// exacte : un ajout de plus fait rougir ces tests, un ajout de moins fait rougir l'aide. La 14k est la plus récente :
// un test figé l'applique avant `withoutMission14i`. Aucun `x-roles` existant n'est modifié par la 14k.
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

/** Chemins entièrement nouveaux. */
export const MISSION_14K_PATHS = [
  '/platform/admins',
  '/platform/admins/{assignment_id}/revoke',
  '/ledgers/{ledger_id}/cash-deposits',
] as const;
/** Méthode nouvelle sur un chemin qui existait déjà (`/kyc-verifications` n'avait que `post`). */
export const MISSION_14K_METHODS = [['/kyc-verifications', 'get']] as const;
export const MISSION_14K_OPERATIONS = [
  'listPlatformAdmins',
  'revokePlatformAdmin',
  'listKycVerifications',
  'listCashDeposits',
] as const;
export const MISSION_14K_SCHEMAS = [
  'PlatformAdmin',
  'PlatformAdminPage',
  'KycVerificationPage',
  'CashDeposit',
  'CashDepositPage',
] as const;

function fail(what: string): never {
  throw new Error(`withoutMission14k : ajout de la 14k introuvable dans le contrat (${what})`);
}

/** Copie du contrat sans les ajouts de la mission 14k. */
export function withoutMission14k(spec: Obj): Obj {
  const copy = structuredClone(spec);
  const paths = copy.paths as Obj;
  const found = new Set<string>();
  const collect = (item: Obj, method?: string) => {
    for (const [m, op] of Object.entries(item)) {
      if (method !== undefined && m !== method) continue;
      const id = (op as Obj | null)?.operationId;
      if (typeof id === 'string') found.add(id);
    }
  };
  for (const path of MISSION_14K_PATHS) {
    if (!(path in paths)) fail(path);
    collect(paths[path] as Obj);
    delete paths[path];
  }
  for (const [path, method] of MISSION_14K_METHODS) {
    const item = paths[path] as Obj | undefined;
    if (!item || !(method in item)) fail(`${method} ${path}`);
    collect(item, method);
    delete item[method];
  }
  for (const id of MISSION_14K_OPERATIONS) if (!found.has(id)) fail(`opération ${id}`);
  if (found.size !== MISSION_14K_OPERATIONS.length)
    fail('opération en trop dans les chemins retirés');
  const schemas = (copy.components as Obj).schemas as Obj;
  for (const name of MISSION_14K_SCHEMAS) {
    if (!(name in schemas)) fail(name);
    delete schemas[name];
  }
  return copy;
}
