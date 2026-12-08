import { EVENT_STATUSES, type EventStatus } from './status';

/** Statut qui suit `s` dans l'ordre du cycle de vie ; `null` pour le dernier (CLOSED) ou un statut inconnu. */
export function nextStatus(s: EventStatus | string): EventStatus | null {
  const i = (EVENT_STATUSES as string[]).indexOf(s);
  return i >= 0 && i < EVENT_STATUSES.length - 1 ? EVENT_STATUSES[i + 1]! : null;
}
