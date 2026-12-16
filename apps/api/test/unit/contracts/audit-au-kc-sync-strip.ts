// Audit du back-office, mission AU, WP18 (question A8, exception A16, ADR-381) : la propriété en lecture seule
// `kc_sync_pending` de `StaffUser` est retirée ici, avant les comparaisons « rien d'autre ne change » des missions
// antérieures. Elle n'est PAS dans `StaffUser.required` (la garde de stabilité refuse un ajout à un `required`
// préexistant). Gardé par `tools/contract-stability` (référence épinglée, empreinte de la propriété).
type Obj = Record<string, unknown>;

export const KC_SYNC_PROPERTY = 'kc_sync_pending';

export function withoutAuditAuKcSync<T>(spec: T): T {
  const copy = structuredClone(spec) as { components: { schemas: Record<string, Obj> } };
  const staffUser = copy.components.schemas['StaffUser'] as {
    properties: Record<string, unknown>;
  };
  delete staffUser.properties[KC_SYNC_PROPERTY];
  return copy as T;
}
