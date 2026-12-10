// Aide des tests de contrat figés avant la mission 14i : retire du contrat courant les seuls ajouts de la 14i
// (dix-neuf opérations des appels des stands, de la redevance et des jours fermés, décidées par le porteur le
// 08/12/2026, ADR-328) pour retrouver le contrat d'avant. Ce n'est pas une suite de tests. Chaque ajout retiré doit
// exister : s'il manque, l'aide lève une erreur. Les tests « aucun ajout » qui l'utilisent rendent donc la liste
// exacte : un ajout de plus fait rougir ces tests, un ajout de moins fait rougir l'aide. La 14k est la plus récente ; la 14i vient ensuite :
// un test figé l'applique après `withoutMission14k`, avant `withoutMission14h`. Aucun `x-roles` existant n'est modifié par la 14i.
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

export const MISSION_14I_PATHS = [
  '/device/stand-calls',
  '/device/stand-calls/current',
  '/device/stand-calls/current/cancel',
  '/events/{event_id}/stand-calls',
  '/stand-calls/{call_id}',
  '/stand-calls/{call_id}/take',
  '/stand-calls/{call_id}/close',
  '/royalty-lines',
  '/royalty-lines/{line_id}',
  '/royalty-lines/{line_id}/validate',
  '/royalty-lines/{line_id}/block',
  '/royalty-lines/{line_id}/unblock',
  '/royalty-lines/{line_id}/confirm-payment',
  '/royalty-lines/{line_id}/contest',
  '/operators/{operator_id}/royalty-contest-delay',
  '/platform/closed-days',
  '/platform/closed-days/{closed_day_id}',
] as const;
export const MISSION_14I_OPERATIONS = [
  'createStandCall',
  'getCurrentStandCall',
  'cancelStandCall',
  'listEventStandCalls',
  'getStandCall',
  'takeStandCall',
  'closeStandCall',
  'listRoyaltyLines',
  'getRoyaltyLine',
  'validateRoyaltyLine',
  'blockRoyaltyLine',
  'unblockRoyaltyLine',
  'confirmRoyaltyPayment',
  'contestRoyaltyLine',
  'getRoyaltyContestDelay',
  'setRoyaltyContestDelay',
  'listClosedDays',
  'addClosedDay',
  'removeClosedDay',
] as const;
export const MISSION_14I_SCHEMAS = [
  'StandCallReason',
  'StandCallOutcome',
  'StandCallStatus',
  'StandCallCreate',
  'StandCallClose',
  'StandCallDeviceView',
  'StandCall',
  'StandCallPage',
  'RoyaltyLineStatus',
  'RoyaltyLine',
  'RoyaltyLinePage',
  'RoyaltyLineValidate',
  'RoyaltyLineReason',
  'RoyaltyPaymentConfirm',
  'RoyaltyContestDelay',
  'RoyaltyContestDelaySet',
  'ClosedDayKind',
  'ClosedDay',
  'ClosedDayCreate',
  'ClosedDayList',
] as const;

function fail(what: string): never {
  throw new Error(`withoutMission14i : ajout de la 14i introuvable dans le contrat (${what})`);
}

/** Copie du contrat sans les ajouts de la mission 14i. */
export function withoutMission14i(spec: Obj): Obj {
  const copy = structuredClone(spec);
  const paths = copy.paths as Obj;
  const found = new Set<string>();
  for (const path of MISSION_14I_PATHS) {
    if (!(path in paths)) fail(path);
    for (const method of Object.values(paths[path] as Obj)) {
      const id = (method as Obj | null)?.operationId;
      if (typeof id === 'string') found.add(id);
    }
    delete paths[path];
  }
  for (const id of MISSION_14I_OPERATIONS) if (!found.has(id)) fail(`opération ${id}`);
  if (found.size !== MISSION_14I_OPERATIONS.length)
    fail('opération en trop dans les chemins retirés');
  const schemas = (copy.components as Obj).schemas as Obj;
  for (const name of MISSION_14I_SCHEMAS) {
    if (!(name in schemas)) fail(name);
    delete schemas[name];
  }
  return copy;
}
