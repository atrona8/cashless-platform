// Cas de la matrice x-roles : administrateurs du commerçant par le `MERCHANT_ADMIN` (MCH-08, mission AU, WP16, ADR-380).
// `MERCHANT_ADMIN` seul ; les autres rôles du personnel sont refusés en 403 (le rôle est contrôlé avant la portée).
import { randomUUID } from 'node:crypto';
import { freshAssignment, managedTarget } from './mission-e.cases';
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  {
    operationId: 'inviteMerchantAdmin',
    note: 'ADR-380 : e-mail distinct à chaque appel ; le rôle et la portée viennent du chemin.',
    prepare: (fx) =>
      Promise.resolve({
        method: 'POST',
        path: `/merchants/${fx.ids.merchant_id}/admins`,
        body: { display_name: 'Invitée matrice', email: `matrice-${randomUUID()}@festival.test` },
      }),
  },
  {
    operationId: 'resendMerchantAdminInvitation',
    note: 'ADR-380 : administrateur frais du commerçant à chaque appel (jamais l’appelant).',
    prepare: async (fx) => ({
      method: 'POST',
      path: `/merchants/${fx.ids.merchant_id}/admins/${(await freshAssignment(fx, managedTarget(fx, 'MERCHANT_ADMIN'))).assignmentId}/invitation`,
    }),
  },
  {
    operationId: 'removeMerchantAdmin',
    note: 'ADR-380 : administrateur frais du commerçant à chaque appel (un appel déclaré le retire).',
    prepare: async (fx) => ({
      method: 'POST',
      path: `/merchants/${fx.ids.merchant_id}/admins/${(await freshAssignment(fx, managedTarget(fx, 'MERCHANT_ADMIN'))).assignmentId}/remove`,
    }),
  },
];
