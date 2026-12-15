/** Ajout de l'audit du back-office, mission AU-1 (ADR-373) : remontée des terminaux avant le règlement (UX-019). */
export const ADDED_AU1 = [
  ['getEventDeviceSyncStatus', 'GET', '/events/{event_id}/device-sync-status'],
] as const;
