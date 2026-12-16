// Audit du back-office, mission AU-4 (ADR-376) : le renommage `cash_refund_single_max` → `deposit_cash_return_single_max`
// (et son plafond `…_cap`) est annulé ici avant les comparaisons « rien d'autre ne change » des missions antérieures.
// La propriété renommée n'est plus dans `Event.required` (la garde de stabilité n'admet pas un ajout à `required`) :
// l'ancienne y est remise à sa place d'origine. Gardé par `tools/contract-stability` (référence épinglée).
export const RENAMED_BACK: ReadonlyArray<readonly [string, string]> = [
  ['deposit_cash_return_single_max', 'cash_refund_single_max'],
];

export function withoutAuditAu4<T>(spec: T): T {
  let text = JSON.stringify(spec);
  for (const [now, before] of RENAMED_BACK) text = text.split(now).join(before);
  const copy = JSON.parse(text) as {
    components: { schemas: { Event: { required: string[] } } };
  };
  const required = copy.components.schemas.Event.required;
  if (!required.includes('cash_refund_single_max'))
    required.splice(required.indexOf('sync_deadline_hours'), 0, 'cash_refund_single_max');
  return copy as T;
}
