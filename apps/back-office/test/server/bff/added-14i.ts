/**
 * Les 16 ajouts de la mission 14i (liste en dur : nom, méthode du contrat, chemin) : seize opérations du personnel
 * (`kitty-specs/back-office-appels-redevance-01M9ATR7/contracts/interfaces-lots.md` §4). Les trois opérations
 * `DEVICE` (`createStandCall`, `getCurrentStandCall`, `cancelStandCall`) n'entrent pas au relais.
 */
export const ADDED_14I = [
  ['listEventStandCalls', 'GET', '/events/{event_id}/stand-calls'],
  ['getStandCall', 'GET', '/stand-calls/{call_id}'],
  ['takeStandCall', 'POST', '/stand-calls/{call_id}/take'],
  ['closeStandCall', 'POST', '/stand-calls/{call_id}/close'],
  ['listRoyaltyLines', 'GET', '/royalty-lines'],
  ['getRoyaltyLine', 'GET', '/royalty-lines/{line_id}'],
  ['validateRoyaltyLine', 'POST', '/royalty-lines/{line_id}/validate'],
  ['blockRoyaltyLine', 'POST', '/royalty-lines/{line_id}/block'],
  ['unblockRoyaltyLine', 'POST', '/royalty-lines/{line_id}/unblock'],
  ['confirmRoyaltyPayment', 'POST', '/royalty-lines/{line_id}/confirm-payment'],
  ['contestRoyaltyLine', 'POST', '/royalty-lines/{line_id}/contest'],
  ['getRoyaltyContestDelay', 'GET', '/operators/{operator_id}/royalty-contest-delay'],
  ['setRoyaltyContestDelay', 'PUT', '/operators/{operator_id}/royalty-contest-delay'],
  ['listClosedDays', 'GET', '/platform/closed-days'],
  ['addClosedDay', 'POST', '/platform/closed-days'],
  ['removeClosedDay', 'DELETE', '/platform/closed-days/{closed_day_id}'],
] as const;
