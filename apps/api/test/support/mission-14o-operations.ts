// Liste FIGÉE des quatre lectures ajoutées au contrat par la mission 14o (graphes d'un événement, ADR-409). Partagée par
// les balayages d'isolement et les tests de contrat ; les cas sont dans `backoffice-isolation-cases/event-charts.cases.ts`
// et `x-roles-cases/event-charts.cases.ts`.
export const MISSION_14O_OPERATIONS: readonly string[] = [
  'getEventActivityChart',
  'getEventRankingsChart',
  'getEventTopupsChart',
  'getEventFieldChart',
];
