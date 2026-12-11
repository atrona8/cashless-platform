// Cas de la matrice x-roles : organization (mission routes-backoffice, WP10 ; interfaces.md §3, research D3).
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  { operationId: 'createPspConfiguration' },
  {
    operationId: 'storePspSecret',
    note: 'ADR-348 : dépôt au nom de l’organisateur de la matrice (faux coffre, nom tiré au hasard à chaque appel).',
    prepare: (fx) =>
      Promise.resolve({
        method: 'POST',
        path: `/organizers/${fx.ids.organizer_id}/psp-secrets`,
        body: {
          holder_party_id: fx.ids.organizer_id,
          provider: 'STRIPE',
          credentials: { secret_key: 'sk_test_matrice' },
          notification_secret: 'whsec_matrice',
        },
      }),
  },
  { operationId: 'listPspConfigurations' },
  { operationId: 'getPspConfiguration' },
  { operationId: 'listOrganizers' },
  { operationId: 'createOrganizer' },
  { operationId: 'getOrganizer' },
  { operationId: 'updateOrganizer' },
  { operationId: 'listOrganizerContracts' },
  { operationId: 'createOrganizerContract' },
  { operationId: 'createOrganizerContractVersion' },
  { operationId: 'listMerchants' },
  { operationId: 'createMerchant' },
  { operationId: 'getMerchant' },
  { operationId: 'updateMerchant' },
  { operationId: 'listAccountMappings' },
  { operationId: 'createAccountMappingVersion' },
  { operationId: 'exportAccounting' },
];
