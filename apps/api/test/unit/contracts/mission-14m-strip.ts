// Aide des tests de contrat figés avant la mission 14m : retire du contrat courant les seuls ajouts de la 14m
// (dix-neuf opérations, vingt-cinq schémas, deux codes de problème, décidés par le porteur le 10/12/2026, ADR-332) et
// RESTAURE les deux modifications d'une opération existante (`requestWalletUnblock` : `x-roles` redevenu
// `ORGANIZER_ADMIN` et description d'origine) pour retrouver le contrat d'avant. Ce n'est pas une suite de tests.
// Chaque ajout retiré doit exister : s'il manque, l'aide lève une erreur. Les tests « aucun ajout » qui l'utilisent
// rendent donc la liste exacte : un ajout de plus fait rougir ces tests, un ajout de moins fait rougir l'aide. La 14m
// est la plus récente : un test figé l'applique avant `withoutMission14k`.
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

/** Chemins entièrement nouveaux. */
export const MISSION_14M_PATHS = [
  '/device/sale-reversal-requests',
  '/events/{event_id}/sale-reversal-requests',
  '/sale-reversal-requests/{request_id}/validate',
  '/sale-reversal-requests/{request_id}/refuse',
  '/operators/{operator_id}/blocked-wallets',
  '/staff/me/notifications',
  '/staff/me/notifications/unread-count',
  '/staff/me/notifications/{notification_id}/read',
  '/operators/{operator_id}/sms-account',
  '/operators/{operator_id}/sms-account/state',
  '/operators/{operator_id}/sms-account/test',
  '/merchants/{merchant_id}/payouts',
  '/merchants/{merchant_id}/admins',
  '/platform/overview',
  '/events/{event_id}/suspense-balance',
  '/operators/{operator_id}/audit-events',
  '/operators/{operator_id}/users/{user_id}/cashier-access',
] as const;
export const MISSION_14M_OPERATIONS = [
  'createSaleReversalRequest',
  'listDeviceSaleReversalRequests',
  'listEventSaleReversalRequests',
  'validateSaleReversalRequest',
  'refuseSaleReversalRequest',
  'listBlockedAppWallets',
  'listStaffNotifications',
  'getStaffNotificationUnreadCount',
  'markStaffNotificationRead',
  'getOperatorSmsAccount',
  'setOperatorSmsAccount',
  'setOperatorSmsAccountState',
  'testOperatorSmsAccount',
  'listMerchantPayouts',
  'listMerchantAdmins',
  'getPlatformOverview',
  'getEventSuspenseBalance',
  'listOperatorAuditEvents',
  'resendCashierAccess',
] as const;
export const MISSION_14M_SCHEMAS = [
  'SaleReversalRequestStatus',
  'SaleReversalRequestCreate',
  'SaleReversalRefusal',
  'SaleReversalRequestDeviceView',
  'SaleReversalRequestDevicePage',
  'SaleReversalRequest',
  'SaleReversalRequestPage',
  'BlockedAppWallet',
  'BlockedAppWalletPage',
  'StaffNotification',
  'StaffNotificationPage',
  'StaffNotificationUnreadCount',
  'SmsProvider',
  'SmsFailureCode',
  'OperatorSmsAccount',
  'OperatorSmsAccountUpdate',
  'OperatorSmsAccountState',
  'OperatorSmsTestResult',
  'MerchantPayout',
  'MerchantPayoutPage',
  'MerchantAdmin',
  'MerchantAdminPage',
  'PlatformOverview',
  'EventSuspenseBalance',
  'CashierAccessCode',
] as const;
/** Codes de problème ajoutés à `ProblemCode` (énumération et lignes de description). */
export const MISSION_14M_PROBLEM_CODES = ['SMS_SECRET_MISSING', 'SMS_ACCOUNT_NOT_TESTED'] as const;

const UNBLOCK_PATH = '/wallets/{wallet_id}/unblock/approval-requests';

function fail(what: string): never {
  throw new Error(`withoutMission14m : ajout de la 14m introuvable dans le contrat (${what})`);
}

function replaceOnce(text: string, from: string, to: string, what: string): string {
  if (!text.includes(from)) fail(what);
  return text.replace(from, to);
}

/** Copie du contrat sans les ajouts de la mission 14m, `requestWalletUnblock` restaurée. */
export function withoutMission14m(spec: Obj): Obj {
  const copy = structuredClone(spec);
  const paths = copy.paths as Obj;
  const found = new Set<string>();
  for (const path of MISSION_14M_PATHS) {
    if (!(path in paths)) fail(path);
    for (const op of Object.values(paths[path] as Obj)) {
      const id = (op as Obj | null)?.operationId;
      if (typeof id === 'string') found.add(id);
    }
    delete paths[path];
  }
  for (const id of MISSION_14M_OPERATIONS) if (!found.has(id)) fail(`opération ${id}`);
  if (found.size !== MISSION_14M_OPERATIONS.length)
    fail('opération en trop dans les chemins retirés');
  const schemas = (copy.components as Obj).schemas as Obj;
  for (const name of MISSION_14M_SCHEMAS) {
    if (!(name in schemas)) fail(name);
    delete schemas[name];
  }
  // Codes de problème : énumération et lignes de description (une puce `- \`CODE\` (statut) : …` et ses suites).
  const problem = schemas.ProblemCode as Obj;
  const codes = problem.enum as string[];
  for (const code of MISSION_14M_PROBLEM_CODES) {
    const at = codes.indexOf(code);
    if (at < 0) fail(`code ${code}`);
    codes.splice(at, 1);
    const bullet = new RegExp(`\\n( *)- \`${code}\` \\(\\d+\\)[^\\n]*(\\n\\1  [^\\n]*)*`, 'u');
    const description = problem.description as string;
    if (!bullet.test(description)) fail(`description de ${code}`);
    problem.description = description.replace(bullet, '');
  }
  // `requestWalletUnblock` : droit et description d'avant (ORGANIZER_ADMIN seul).
  const unblock = (paths[UNBLOCK_PATH] as Obj | undefined)?.post as Obj | undefined;
  if (!unblock || unblock.operationId !== 'requestWalletUnblock') fail('requestWalletUnblock');
  if (JSON.stringify(unblock['x-roles']) !== '["OPERATOR_ADMIN"]')
    fail('x-roles de requestWalletUnblock');
  unblock['x-roles'] = ['ORGANIZER_ADMIN'];
  let text = unblock.description as string;
  text = replaceOnce(
    text,
    "Rôle `OPERATOR_ADMIN` seul (décision du porteur du 10/12/2026, ADR-332, SPEC 2.0 §3.4) : `ORGANIZER_ADMIN` n'a plus ce\ndroit. Exige une réauthentification récente (`auth_time` de moins de 300 secondes) : sinon `401 REAUTH_REQUIRED`,\navant tout effet. Action",
    'Rôle `ORGANIZER_ADMIN` seul. Action',
    'description de requestWalletUnblock',
  );
  text = replaceOnce(
    text,
    "Un autre `OPERATOR_ADMIN` du prestataire (≠ auteur) l'approuve",
    "Une autre personne (≠ auteur) l'approuve",
    'approbateur de requestWalletUnblock',
  );
  unblock.description = text;
  return copy;
}
