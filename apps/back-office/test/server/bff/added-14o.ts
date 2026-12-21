/** Ajouts de la mission 14o au relais : les quatre graphes d'un événement (ADR-409), lectures seules. */
export const ADDED_14O = [
  ['getEventActivityChart', 'GET', '/events/{event_id}/charts/activity'],
  ['getEventRankingsChart', 'GET', '/events/{event_id}/charts/rankings'],
  ['getEventTopupsChart', 'GET', '/events/{event_id}/charts/topups'],
  ['getEventFieldChart', 'GET', '/events/{event_id}/charts/field'],
] as const;
