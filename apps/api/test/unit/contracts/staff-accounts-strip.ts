// Aide des tests de contrat figés avant les ajouts hors mission des 10 et 11/12/2026 : retire du contrat courant les seuls
// ajouts de `createStaffAccount` (chemin `/operators/{operator_id}/staff-accounts`, ADR-346) et de `storePspSecret`
// (chemin `/organizers/{organizer_id}/psp-secrets`, ADR-348), leurs opérations et leurs deux schémas chacun, puis
// `getOperatorDeskDebt` (ADR-350, chemin seul). Ce n'est pas une suite de tests. Chaque ajout retiré doit exister : s'il manque, l'aide
// lève une erreur. Ajout le plus récent : appliqué avant `withoutMissionW`.
import { withoutMissionE } from './mission-e-strip';
import { withoutMissionK } from './mission-k-strip';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

export const STAFF_ACCOUNTS_PATHS = [
  '/operators/{operator_id}/staff-accounts',
  '/organizers/{organizer_id}/psp-secrets',
  '/operators/{operator_id}/ledgers/{ledger_id}/desk-debt',
] as const;
export const STAFF_ACCOUNTS_OPERATIONS = [
  'createStaffAccount',
  'storePspSecret',
  'getOperatorDeskDebt',
] as const;
export const STAFF_ACCOUNTS_SCHEMAS = [
  'StaffAccountCreate',
  'StaffAccountCreated',
  'PspSecretCreate',
  'PspSecretStored',
] as const;

export function withoutStaffAccounts(spec: Obj): Obj {
  // Mission E (ADR-358 à 362) : ajout le plus récent, retiré en premier, puis la mission K (ADR-353 à 355).
  const copy = structuredClone(withoutMissionK(withoutMissionE(spec)));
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
  // ADR-349 : `createOrganizerConfigVersion` réservé au prestataire ; on RESTAURE ses rôles et sa description d'origine.
  const op = (paths['/operators/{operator_id}/organizers/{organizer_id}/config-versions'] as Obj)
    ?.post as Obj | undefined;
  if (!op || JSON.stringify(op['x-roles']) !== JSON.stringify(['OPERATOR_ADMIN']))
    throw new Error('withoutStaffAccounts : createOrganizerConfigVersion inattendu');
  op['x-roles'] = ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN'];
  op.description = ORGANIZER_CONFIG_DESCRIPTION_BEFORE;
  return copy;
}

/** Description de `createOrganizerConfigVersion` avant ADR-349 (texte exact de main). */
const ORGANIZER_CONFIG_DESCRIPTION_BEFORE =
  "Crée la version suivante du niveau `ORGANIZER` (contenu complet). Chaque clé n'est acceptée que du rôle qui la\n" +
  "règle (catalogue des réglages) : clé d'un autre rôle modifiée : `403 FORBIDDEN`, rien n'est écrit. Hors bornes\n" +
  ': `422 VALIDATION_FAILED` (`violations`). Journalisé (`CONFIG_VERSION_CREATED`). Rôles : `OPERATOR_ADMIN`,\n' +
  '`ORGANIZER_ADMIN` de cet organisateur.\n';
