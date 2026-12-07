import type { BadgeTone } from '@/components/ui/badge';

export const MEDIA_STATUSES = [
  'PERSONALIZED',
  'ISSUED',
  'ACTIVE',
  'SUSPENDED',
  'REPLACED',
  'BLACKLISTED',
  'RELEASED',
  'RETIRED',
  'DESTROYED',
] as const;

const TONES: Record<string, BadgeTone> = {
  ACTIVE: 'ok',
  ISSUED: 'ok',
  SUSPENDED: 'warn',
  BLACKLISTED: 'danger',
  DESTROYED: 'danger',
};

/** Statut inconnu : ton neutre (le libellé retombe sur la valeur brute). */
export function statusTone(status: string): BadgeTone {
  return TONES[status] ?? 'neutral';
}
