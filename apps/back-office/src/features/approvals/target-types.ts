import type { ObjectType } from '@/lib/names/types';

/** Type de l'objet visé par une action à deux personnes, quand son nom se lit ; sinon l'identifiant court. */
export const TARGET_TYPES: Readonly<Record<string, ObjectType>> = {
  EVENT_GO_LIVE: 'event',
  EVENT_SETTINGS_CHANGE: 'event',
  EVENT_OPERATOR_SETTINGS_CHANGE: 'event',
  EVENT_PSP_SELECTION: 'event',
  FEE_RULE_CHANGE: 'event',
  PARTICIPATION_CHANGE: 'event',
  WAIVE_SEQ_GAP: 'device',
};
