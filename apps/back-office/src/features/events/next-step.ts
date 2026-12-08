import type { EventStatus } from './status';

/** Cycle de vie d'un événement (§12.1), dans l'ordre : table explicite, indépendante de l'ordre des clés d'un objet. */
const LIFECYCLE: readonly EventStatus[] = [
  'DRAFT',
  'LIVE',
  'CLOSING',
  'RECONCILING',
  'SETTLING',
  'CLOSED',
];

/** Statut qui suit `s` dans l'ordre du cycle de vie ; `null` pour le dernier (CLOSED) ou un statut inconnu. */
export function nextStatus(s: EventStatus | string): EventStatus | null {
  const i = (LIFECYCLE as readonly string[]).indexOf(s);
  return i >= 0 && i < LIFECYCLE.length - 1 ? LIFECYCLE[i + 1]! : null;
}
