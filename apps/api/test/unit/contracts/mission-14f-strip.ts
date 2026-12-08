// Aide des tests de contrat figés avant la mission 14f : retire du contrat courant les seuls ajouts de la 14f
// (tableau de bord, grand livre de l'app, compte d'envoi des e-mails, réauthentification ; ajouts rétrocompatibles
// décidés par le porteur, C-001) pour retrouver le contrat d'avant. Ce n'est pas une suite de tests. Chaque ajout
// retiré doit exister : s'il manque, l'aide lève une erreur. Les tests « aucun ajout » qui l'utilisent rendent donc
// la liste exacte : un ajout de plus fait rougir ces tests, un ajout de moins fait rougir l'aide.
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

export const MISSION_14F_PATHS = [
  '/operators/{operator_id}/dashboard',
  '/operators/{operator_id}/app-ledger',
  '/operators/{operator_id}/email-settings',
  '/operators/{operator_id}/email-settings/test',
] as const;
export const MISSION_14F_OPERATIONS = [
  'getOperatorDashboard',
  'getOperatorAppLedger',
  'getOperatorEmailSettings',
  'setOperatorEmailSettings',
  'sendOperatorTestEmail',
] as const;
export const MISSION_14F_SCHEMAS = [
  'OperatorDashboard',
  'OperatorAppLedger',
  'OperatorEmailSettings',
  'OperatorEmailSettingsUpdate',
  'OperatorTestEmailResult',
] as const;
/** Codes ajoutés en fin de `ProblemCode.enum`, dans cet ordre. */
export const MISSION_14F_PROBLEM_CODES = [
  'EMAIL_SETTINGS_NOT_SET',
  'SMTP_PASSWORD_MISSING',
  'RECIPIENT_MISSING',
  'SMTP_HOST_NOT_ALLOWED',
  'REAUTH_REQUIRED',
] as const;

/** Puces de la 14f dans `ProblemCode.description` : de la puce `EMAIL_SETTINGS_NOT_SET` à la fin de `REAUTH_REQUIRED`. */
const BULLETS =
  /^- `EMAIL_SETTINGS_NOT_SET` [\s\S]*?^- `REAUTH_REQUIRED` [\s\S]*?\(setOperatorEmailSettings et sendOperatorTestEmail : garde de l'API ; autres écritures du personnel : relais\)\.\n/m;

function fail(what: string): never {
  throw new Error(`withoutMission14f : ajout de la 14f introuvable dans le contrat (${what})`);
}

/** Copie du contrat sans les ajouts de la mission 14f. */
export function withoutMission14f(spec: Obj): Obj {
  const copy = structuredClone(spec);
  const paths = copy.paths as Obj;
  for (const path of MISSION_14F_PATHS) {
    if (!(path in paths)) fail(path);
    delete paths[path];
  }
  const schemas = (copy.components as Obj).schemas as Obj;
  for (const name of MISSION_14F_SCHEMAS) {
    if (!(name in schemas)) fail(name);
    delete schemas[name];
  }
  const problem = schemas.ProblemCode as Obj;
  const values = problem.enum as string[];
  const tail = values.slice(values.length - MISSION_14F_PROBLEM_CODES.length);
  if (JSON.stringify(tail) !== JSON.stringify(MISSION_14F_PROBLEM_CODES))
    fail('fin de ProblemCode.enum');
  problem.enum = values.slice(0, values.length - MISSION_14F_PROBLEM_CODES.length);
  const description = String(problem.description);
  if (!BULLETS.test(description)) fail('puces de ProblemCode.description');
  problem.description = description.replace(BULLETS, '');
  return copy;
}
