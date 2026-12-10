// Cas de la matrice x-roles : lectures du commerçant, de l'organisateur et de la plateforme (mission 14m, WP08).
// Les paramètres de chemin (`merchant_id`, `event_id`) viennent du monde de la matrice : le défaut du registre suffit.
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  {
    operationId: 'listMerchantPayouts',
    note: 'MERCHANT_ADMIN seul : les autres rôles du personnel sont refusés en 403 (le rôle est contrôlé avant la portée).',
  },
  {
    operationId: 'listMerchantAdmins',
    note: 'MERCHANT_ADMIN seul : les autres rôles du personnel sont refusés en 403 (le rôle est contrôlé avant la portée).',
  },
  {
    operationId: 'getEventSuspenseBalance',
    note: 'OPERATOR_ADMIN et ORGANIZER_ADMIN de l’événement ; les autres rôles sont refusés en 403.',
  },
  {
    operationId: 'getPlatformOverview',
    note: 'PLATFORM_ADMIN seul : aucun objet, lecture seule.',
  },
];
