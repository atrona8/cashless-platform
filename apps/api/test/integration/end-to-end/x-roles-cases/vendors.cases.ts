// Cas de la matrice x-roles : vendors (mission routes-backoffice, WP10 ; interfaces.md §3, research D3).
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  {
    operationId: 'listVendors',
    note: "ADR-377 (OP-N348) : l'ORGANIZER_ADMIN est déclaré ; l'objet du jeu d'essai n'est pas un commerçant interne de son organisateur : 404 identique à l'inexistant, jamais 403 FORBIDDEN. La borne est prouvée par vendors.spec.ts.",
  },
  { operationId: 'createVendor' },
  {
    operationId: 'getVendor',
    note: 'ADR-377 (OP-N348) : même borne que listVendors, par le commerçant du vendeur (404 hors borne). Prouvée par vendors.spec.ts.',
  },
  { operationId: 'setVendorPin' },
  { operationId: 'setVendorStatus' },
  { operationId: 'setVendorPosAccess' },
  {
    operationId: 'listTerminalVendors',
    external:
      'DEVICE seulement : aucun rôle du personnel déclaré ; le personnel est seulement refusé (sonde).',
  },
  {
    operationId: 'openVendorSession',
    external:
      'VENDOR/DEVICE seulement : aucun rôle du personnel déclaré ; le personnel est seulement refusé (sonde).',
  },
  {
    operationId: 'closeVendorSession',
    external:
      'DEVICE seulement : aucun rôle du personnel déclaré ; le personnel est seulement refusé (sonde).',
  },
];
