import type { components } from '@cashless/contracts';
import type { BadgeTone } from '@/components/ui/badge';

export type EventStatus = components['schemas']['EventStatus'];

/** Exhaustif par construction : le compilateur refuse un statut du contrat oublié. */
const TONES: Record<EventStatus, BadgeTone> = {
  DRAFT: 'neutral',
  LIVE: 'ok',
  CLOSING: 'warn',
  RECONCILING: 'warn',
  SETTLING: 'info',
  CLOSED: 'neutral',
};

export const EVENT_STATUSES = Object.keys(TONES) as EventStatus[];
export const eventStatusTone = (s: EventStatus): BadgeTone => TONES[s];
