// Cas `x-roles` des notifications du personnel (14m, WP05 ; COM-08) : les trois opérations sont ouvertes à tout le
// personnel (chacun ne voit que SES notifications) ; aucun rôle déclaré n'est refusé pour droit. Le marquage vise un
// identifiant inconnu : 404 neutre pour tous (jamais 403), ce que la matrice admet pour un rôle déclaré.
import { randomUUID } from 'node:crypto';
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  { operationId: 'listStaffNotifications' },
  { operationId: 'getStaffNotificationUnreadCount' },
  {
    operationId: 'markStaffNotificationRead',
    prepare: () => ({
      method: 'POST',
      path: `/staff/me/notifications/${randomUUID()}/read`,
      body: {},
    }),
    note: 'Notification inconnue : 404 neutre pour tout rôle (la portée est la personne du jeton, aucun droit de rôle).',
  },
];
