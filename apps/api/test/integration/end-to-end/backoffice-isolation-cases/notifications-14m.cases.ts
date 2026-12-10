// Cas d'isolement des notifications du personnel (14m, WP05 ; COM-08). La portée est la personne du jeton : les deux
// lectures sont sans objet (la personne de B ne reçoit aucune notification de A) ; le marquage d'une notification
// adressée à une personne de A par une personne de B est un 404 neutre, la notification de A reste non lue.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../../support/db';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.notificationId) return;
  const id = randomUUID();
  await withOwner((db) =>
    db.query(
      `INSERT INTO staff_notification (id, operator_id, recipient_user_id, kind, event_id, expected_step, reminder_no)
       VALUES ($1, $2, $3, 'CLOSING_REMINDER', $4, 'CLOSING', 1)`,
      [id, fx.w.ops.a, fx.w.organizerAdminA.userId, fx.w.ids.eventA],
    ),
  );
  fx.data.notificationId = id;
  fx.secrets.push(id);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listStaffNotifications',
    method: 'GET',
    path: () => '/staff/me/notifications',
    prepare,
    selfScoped: true,
    note: 'Sans objet : 200 avec les seules notifications de la personne de B (aucune de A).',
  },
  {
    operationId: 'getStaffNotificationUnreadCount',
    method: 'GET',
    path: () => '/staff/me/notifications/unread-count',
    prepare,
    selfScoped: true,
    note: 'Sans objet : 200 avec le seul compte de la personne de B.',
  },
  {
    operationId: 'markStaffNotificationRead',
    method: 'POST',
    path: (fx) => `/staff/me/notifications/${fx.data.notificationId}/read`,
    body: () => ({}),
    prepare,
  },
];
