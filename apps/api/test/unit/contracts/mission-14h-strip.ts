// Aide des tests de contrat figés avant la mission 14h : retire du contrat courant les seuls ajouts de la 14h
// (quatre lectures du back-office et `SUPERVISOR` en lecture seule sur `listDevices` et `getDevice`, décidés par le
// porteur le 08/12/2026, ADR-326) pour retrouver le contrat d'avant. Ce n'est pas une suite de tests. Chaque ajout
// retiré doit exister : s'il manque, l'aide lève une erreur. Les tests « aucun ajout » qui l'utilisent rendent donc
// la liste exacte : un ajout de plus fait rougir ces tests, un ajout de moins fait rougir l'aide. La 14i est la plus
// récente : un test figé applique `withoutMission14i`, puis celle-ci, puis `withoutMission14f`.
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

export const MISSION_14H_PATHS = [
  '/merchants/{merchant_id}/events',
  '/events/{event_id}/blocked-vendors',
  '/audit-events',
  '/platform/identity-settings',
] as const;
export const MISSION_14H_OPERATIONS = [
  'listMerchantEvents',
  'listEventBlockedVendors',
  'listAuditEvents',
  'getPlatformIdentitySettings',
] as const;
export const MISSION_14H_SCHEMAS = [
  'MerchantEvent',
  'MerchantEventPage',
  'BlockedVendor',
  'BlockedVendorPage',
  'AuditEvent',
  'AuditEventPage',
  'PlatformIdentitySettings',
] as const;
/** Opérations existantes dont `x-roles` gagne `SUPERVISOR` (lecture) : chemin, méthode, textes d'avant et d'après. */
export const MISSION_14H_WIDENED = [
  {
    path: '/devices',
    method: 'get',
    withSupervisor: ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN', 'SUPERVISOR'],
    withoutSupervisor: ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN'],
    added:
      "(terminaux des événements de son organisateur) ; `SUPERVISOR` (lecture seule : terminaux de l'événement de\nson rattachement `EVENT` ; hors de cet événement : `404`). Aucune clé, aucune empreinte de certificat ni aucun\njeton n'est renvoyé. Pagination par curseur.\n",
    original:
      "(terminaux des événements de son organisateur). Aucune clé, aucune empreinte de certificat ni aucun jeton\nn'est renvoyé. Pagination par curseur.\n",
  },
  {
    path: '/devices/{device_id}',
    method: 'get',
    withSupervisor: ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN', 'SUPERVISOR'],
    withoutSupervisor: ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN'],
    added:
      "d'un événement de son organisateur ; `SUPERVISOR` (lecture seule) pour un terminal de l'événement de son\nrattachement `EVENT`. Terminal d'un autre prestataire ou hors du périmètre : `404` (réponse neutre).\n",
    original:
      "d'un événement de son organisateur. Terminal d'un autre prestataire ou hors du périmètre : `404` (réponse\nneutre).\n",
  },
] as const;

function fail(what: string): never {
  throw new Error(`withoutMission14h : ajout de la 14h introuvable dans le contrat (${what})`);
}

/** Copie du contrat sans les ajouts de la mission 14h. */
export function withoutMission14h(spec: Obj): Obj {
  const copy = structuredClone(spec);
  const paths = copy.paths as Obj;
  for (const path of MISSION_14H_PATHS) {
    if (!(path in paths)) fail(path);
    delete paths[path];
  }
  const schemas = (copy.components as Obj).schemas as Obj;
  for (const name of MISSION_14H_SCHEMAS) {
    if (!(name in schemas)) fail(name);
    delete schemas[name];
  }
  for (const w of MISSION_14H_WIDENED) {
    const op = (paths[w.path] as Obj | undefined)?.[w.method] as Obj | undefined;
    if (!op) fail(`${w.method} ${w.path}`);
    if (JSON.stringify(op['x-roles']) !== JSON.stringify(w.withSupervisor))
      fail(`x-roles de ${w.method} ${w.path}`);
    op['x-roles'] = [...w.withoutSupervisor];
    const description = String(op.description);
    if (!description.includes(w.added)) fail(`description de ${w.method} ${w.path}`);
    op.description = description.replace(w.added, w.original);
  }
  return copy;
}
