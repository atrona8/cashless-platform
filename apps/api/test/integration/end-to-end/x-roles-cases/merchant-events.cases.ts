// Cas de la matrice x-roles : événements du commerçant (mission 14h, WP02). Le monde de la matrice porte un
// MERCHANT_ADMIN du commerçant participant (`merchant_id`) : le défaut du registre suffit.
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  {
    operationId: 'listMerchantEvents',
    note: 'MERCHANT_ADMIN seul : les autres rôles du personnel sont refusés en 403 (le rôle est contrôlé avant la portée).',
  },
];
