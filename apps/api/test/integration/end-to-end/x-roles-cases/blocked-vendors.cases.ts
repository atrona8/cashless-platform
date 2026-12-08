// Cas de la matrice x-roles : `listEventBlockedVendors` (14h, WP03). Rôles déclarés : OPERATOR_ADMIN, SUPERVISOR.
// Le superviseur du monde de test est rattaché à l'organisateur (portée englobante) : pour l'événement il reçoit
// 404 (pas rattaché à l'événement), ce qui n'est pas un refus de rôle ; l'OPERATOR_ADMIN atteint la route (200).
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  {
    operationId: 'listEventBlockedVendors',
    note: 'SUPERVISOR de portée ORGANIZER : 404 (rattachement EVENT exigé) ; preuve du 200 par rattachement EVENT dans vendors/blocked-vendors.spec.ts.',
  },
];
