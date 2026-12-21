// Aide des tests de contrat figés avant la mission 14o : retire du contrat courant les seuls ajouts de la mission (quatre
// chemins et schémas des graphes, ADR-409 ; quatre noms facultatifs des ventes, ADR-410). Chaque ajout retiré doit
// exister, sinon l'aide lève une erreur. Mission la plus récente : à appliquer en premier.
type Obj = Record<string, unknown>;

export const MISSION_14O_PATHS = ['activity', 'rankings', 'topups', 'field'].map(
  (chart) => `/events/{event_id}/charts/${chart}`,
);
export const MISSION_14O_SCHEMAS = [
  'EventActivityChart',
  'EventRankingsChart',
  'EventTopupsChart',
  'EventFieldChart',
];
export const MISSION_14O_SALE_NAMES = ['pos_name', 'merchant_name', 'vendor_name', 'device_name'];

export function withoutMission14o<T>(spec: T): T {
  const copy = structuredClone(spec) as {
    paths: Obj;
    components: { schemas: Record<string, { properties: Obj }> };
  };
  const drop = (from: Obj, key: string): void => {
    if (!(key in from)) throw new Error(`withoutMission14o : ajout introuvable (${key})`);
    delete from[key];
  };
  for (const path of MISSION_14O_PATHS) drop(copy.paths, path);
  const { schemas } = copy.components;
  for (const name of MISSION_14O_SCHEMAS) drop(schemas, name);
  for (const name of MISSION_14O_SALE_NAMES)
    for (const schema of ['SaleSummary', 'SaleDetail']) drop(schemas[schema]!.properties, name);
  return copy as T;
}
