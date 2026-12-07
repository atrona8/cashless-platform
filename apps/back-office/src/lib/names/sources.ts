import type { OperationId } from '@/generated/operation-roles';
import type { ObjectType } from './types';

export interface NameSource {
  operationId: OperationId | null; // null = aucun nom au contrat (device)
  field: string | null; // champ du nom dans la réponse
}

/**
 * Où lire le nom de chaque type d'objet. `jurisdiction` : le contrat n'a pas de nom de profil, le libellé
 * porte le code pays (« SN · abcd1234 »), choix assumé. `device` : aucun nom au contrat, jamais d'appel.
 */
export const NAME_SOURCES: Readonly<Record<ObjectType, NameSource>> = {
  event: { operationId: 'getEvent', field: 'name' },
  organizer: { operationId: 'getOrganizer', field: 'legal_name' },
  operator: { operationId: 'getOperator', field: 'legal_name' },
  merchant: { operationId: 'getMerchant', field: 'legal_name' },
  jurisdiction: { operationId: 'getJurisdictionProfile', field: 'country_code' },
  user: { operationId: 'listUsers', field: 'display_name' },
  device: { operationId: null, field: null },
};
