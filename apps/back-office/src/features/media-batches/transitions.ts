import type { BadgeTone } from '@/components/ui/badge';

export const BATCH_STATUSES = [
  'ORDERED',
  'PERSONALIZED',
  'DELIVERED',
  'ACTIVE',
  'SUSPENDED',
  'CLOSED',
] as const;

/**
 * Passages admis par le contrat (`setMediaBatchStatus`) : ORDERED → PERSONALIZED → DELIVERED → ACTIVE ⇄ SUSPENDED.
 * La clôture passe par `closeMediaBatch` (hors de ce lot). Un statut inconnu ou `CLOSED` : aucun passage.
 */
const NEXT: Record<string, readonly string[]> = {
  ORDERED: ['PERSONALIZED'],
  PERSONALIZED: ['DELIVERED'],
  DELIVERED: ['ACTIVE'],
  ACTIVE: ['SUSPENDED'],
  SUSPENDED: ['ACTIVE'],
};

export function nextStatuses(status: string): readonly string[] {
  return NEXT[status] ?? [];
}

const TONES: Record<string, BadgeTone> = { ACTIVE: 'ok', SUSPENDED: 'warn', CLOSED: 'neutral' };

export function batchTone(status: string): BadgeTone {
  return TONES[status] ?? 'neutral';
}
