import type { BffOperationId } from '@/lib/api/types';

export type Level = 'platform' | 'operator' | 'organizer';

export const LEVELS: Record<Level, { read: BffOperationId; write: BffOperationId }> = {
  platform: { read: 'listPlatformConfigVersions', write: 'createPlatformConfigVersion' },
  operator: { read: 'listOperatorConfigVersions', write: 'createOperatorConfigVersion' },
  organizer: { read: 'listOrganizerConfigVersions', write: 'createOrganizerConfigVersion' },
};

export const LEVEL_ORDER: Level[] = ['platform', 'operator', 'organizer'];

export function isLevel(v: string): v is Level {
  return (LEVEL_ORDER as string[]).includes(v);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string): boolean => UUID.test(v);

/** Paramètres de chemin des opérations de lecture et d'écriture du niveau (vides : pas de prestataire). */
export function levelParams(
  level: Level,
  operatorId: string,
  organizerId?: string,
): Record<string, string> {
  if (level === 'platform') return {};
  if (level === 'operator') return { operator_id: operatorId };
  return { operator_id: operatorId, organizer_id: organizerId ?? '' };
}
