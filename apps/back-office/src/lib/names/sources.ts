import type { OperationId } from '@/generated/operation-roles';
import type { ObjectType } from './types';

export interface NameSource {
  operationId: OperationId | null; // null = aucune lecture de nom
  /** Champs du nom dans la réponse, par ordre de préférence : le premier non vide l'emporte. */
  fields: readonly string[];
}

/**
 * Où lire le nom de chaque type d'objet. `jurisdiction` : le contrat n'a pas de nom de profil, le libellé
 * porte le code pays (« SN · abcd1234 »), choix assumé. `device` : nom de poste (`station_name`), sinon numéro de
 * série ; `media_batch` : le contrat n'a pas de nom de lot, la référence de commande d'impression en tient lieu
 * (demande du porteur, 7 décembre 2026).
 */
export const NAME_SOURCES: Readonly<Record<ObjectType, NameSource>> = {
  event: { operationId: 'getEvent', fields: ['name'] },
  organizer: { operationId: 'getOrganizer', fields: ['legal_name'] },
  operator: { operationId: 'getOperator', fields: ['legal_name'] },
  merchant: { operationId: 'getMerchant', fields: ['legal_name'] },
  jurisdiction: { operationId: 'getJurisdictionProfile', fields: ['country_code'] },
  user: { operationId: 'listUsers', fields: ['display_name'] },
  device: { operationId: 'getDevice', fields: ['station_name', 'serial'] },
  pos: { operationId: 'getPointOfSale', fields: ['name'] },
  // Une participation se nomme par son commerçant (seconde lecture dans `use-object-name.ts`).
  participation: { operationId: 'getParticipation', fields: ['merchant_id'] },
  media_batch: { operationId: 'getMediaBatch', fields: ['print_order_ref'] },
};
