// Aide des tests de contrat figés avant la mission K (profil de l'utilisateur) : retire du contrat courant les seuls
// ajouts de la mission K (dix-sept chemins, vingt-trois opérations, huit schémas, la propriété customer_id de CustomerSearchResult (E13), trois codes de problème, décision du
// porteur du 12/12/2026, ADR-353 à ADR-355). Ce n'est pas une suite de tests. Chaque ajout retiré doit exister : s'il
// manque, l'aide lève une erreur. La mission K est la plus récente : `withoutStaffAccounts` l'applique en premier.
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

export const MISSION_K_PATHS = [
  '/me/profile',
  '/me/profile/photo',
  '/me/phone-change',
  '/me/phone-change/confirm',
  '/staff/me/profile',
  '/staff/me/profile/photo',
  '/staff/me/phone-verification',
  '/staff/me/phone-verification/confirm',
  '/customers/{customer_id}/profile',
  '/customers/{customer_id}/profile/photo',
  '/users/{user_id}/profile',
  '/users/{user_id}/profile/photo',
  '/operators/{operator_id}/customers/{customer_id}/profile',
  '/operators/{operator_id}/customers/{customer_id}/profile/photo',
  '/operators/{operator_id}/users/{user_id}/profile',
  '/operators/{operator_id}/users/{user_id}/profile/photo',
  '/events/{event_id}/audience-stats',
] as const;
export const MISSION_K_OPERATIONS = [
  'getMyProfile',
  'putMyProfile',
  'putMyProfilePhoto',
  'getMyProfilePhoto',
  'deleteMyProfilePhoto',
  'requestMyPhoneChange',
  'confirmMyPhoneChange',
  'getMyStaffUserProfile',
  'putMyStaffUserProfile',
  'putMyStaffProfilePhoto',
  'getMyStaffProfilePhoto',
  'deleteMyStaffProfilePhoto',
  'requestStaffPhoneVerification',
  'confirmStaffPhoneVerification',
  'getCustomerUserProfile',
  'getCustomerUserProfilePhoto',
  'getStaffUserProfile',
  'getStaffUserProfilePhoto',
  'getOperatorCustomerUserProfile',
  'getOperatorCustomerUserProfilePhoto',
  'getOperatorStaffUserProfile',
  'getOperatorStaffUserProfilePhoto',
  'getEventAudienceStats',
] as const;
export const MISSION_K_SCHEMAS = [
  'UserProfile',
  'StaffUserProfile',
  'UserProfileUpdate',
  'ProfilePhoto',
  'PhoneChangeRequest',
  'PhoneChallenge',
  'PhoneChallengeConfirm',
  'AudienceStats',
] as const;
/** Codes de problème ajoutés à `ProblemCode` (énumération et lignes de description). */
export const MISSION_K_PROBLEM_CODES = [
  'PROFILE_BIRTH_DATE_INVALID',
  'PROFILE_PHOTO_INVALID',
  'PHONE_UNAVAILABLE',
] as const;

function fail(what: string): never {
  throw new Error(`withoutMissionK : ajout de la mission K introuvable dans le contrat (${what})`);
}

/** Copie du contrat sans les ajouts de la mission K. */
export function withoutMissionK(spec: Obj): Obj {
  const copy = structuredClone(spec);
  const paths = copy.paths as Obj;
  const found = new Set<string>();
  for (const path of MISSION_K_PATHS) {
    if (!(path in paths)) fail(path);
    for (const op of Object.values(paths[path] as Obj)) {
      const id = (op as Obj | null)?.operationId;
      if (typeof id === 'string') found.add(id);
    }
    delete paths[path];
  }
  for (const id of MISSION_K_OPERATIONS) if (!found.has(id)) fail(`opération ${id}`);
  if (found.size !== MISSION_K_OPERATIONS.length)
    fail('opération en trop dans les chemins retirés');
  const schemas = (copy.components as Obj).schemas as Obj;
  for (const name of MISSION_K_SCHEMAS) {
    if (!(name in schemas)) fail(name);
    delete schemas[name];
  }
  // E13 : propriété facultative `customer_id` ajoutée à `CustomerSearchResult` (schéma de la mission 11b).
  const search = (schemas.CustomerSearchResult as Obj | undefined)?.properties as Obj | undefined;
  if (!search || !('customer_id' in search)) fail('CustomerSearchResult.customer_id');
  delete search.customer_id;
  const problem = schemas.ProblemCode as Obj;
  const codes = problem.enum as string[];
  for (const code of MISSION_K_PROBLEM_CODES) {
    const at = codes.indexOf(code);
    if (at < 0) fail(`code ${code}`);
    codes.splice(at, 1);
    const bullet = new RegExp(`\\n( *)- \`${code}\` \\(\\d+[^)]*\\)[^\\n]*(\\n\\1  [^\\n]*)*`, 'u');
    const description = problem.description as string;
    if (!bullet.test(description)) fail(`description de ${code}`);
    problem.description = description.replace(bullet, '');
  }
  return copy;
}
