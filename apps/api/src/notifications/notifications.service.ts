// Notifications du personnel (mission 14m, WP05 ; COM-08, `listStaffNotifications`, `getStaffNotificationUnreadCount`,
// `markStaffNotificationRead`). La portée est TOUJOURS la personne du jeton : aucun paramètre ne la désigne. Sous la RLS
// du prestataire, `cashless_app` lit `staff_notification` (SELECT seulement) ; le marquage passe par la fonction
// `staff_notification_mark_read` (la seule écriture). Personne de la plateforme (sans prestataire) : liste vide, compte 0,
// marquage 404 (aucune notification ne lui est adressée). Notification d'autrui ou inconnue : 404 neutre. Aucun audit
// (marquage idempotent, sans effet sur l'argent ni sur les droits).
import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { TenantTx, type TxClient } from '../db/tenant-tx';
import { requestPrincipal } from '../identity/principal';
import { notFound } from '../organization/platform/platform.dto';
import {
  encodeNotificationCursor,
  parseNotificationList,
  REMINDERS_BEFORE_ESCALATION,
  type StaffNotification,
  type StaffNotificationPage,
} from './notifications.dto';

interface NotificationRow {
  id: string;
  kind: StaffNotification['kind'];
  event_id: string;
  event_name: string;
  expected_step: StaffNotification['expected_step'];
  reminder_no: number;
  created_at: Date;
  created_cursor: string;
  read_at: Date | null;
}

const COLUMNS = `n.id, n.kind, n.event_id, e.name AS event_name, n.expected_step, n.reminder_no, n.created_at,
                 n.created_at::text AS created_cursor, n.read_at`;

/** Liste blanche des champs du schéma `StaffNotification` : aucune autre clé. */
export function toStaffNotification(row: NotificationRow): StaffNotification {
  return {
    id: row.id,
    kind: row.kind,
    event_id: row.event_id,
    event_name: row.event_name,
    expected_step: row.expected_step,
    reminder_no: row.reminder_no,
    reminders_before_escalation: REMINDERS_BEFORE_ESCALATION,
    created_at: row.created_at.toISOString(),
    read_at: row.read_at ? row.read_at.toISOString() : null,
  };
}

@Injectable()
export class NotificationsService {
  constructor(private readonly tx: TenantTx) {}

  async list(
    req: Request,
    query: { cursor?: string; limit?: string },
  ): Promise<StaffNotificationPage> {
    const principal = requestPrincipal(req);
    const request = parseNotificationList(query);
    if (principal.operatorId === null) return { data: [], next_cursor: null, has_more: false };
    const { rows } = await this.tx.run(principal.operatorId, (client) =>
      client.query<NotificationRow>(
        `SELECT ${COLUMNS}
           FROM staff_notification n JOIN event e ON e.id = n.event_id
          WHERE n.recipient_user_id = $1
            AND ($2::timestamptz IS NULL OR (n.created_at, n.id) < ($2::timestamptz, $3::uuid))
          ORDER BY n.created_at DESC, n.id DESC
          LIMIT $4`,
        [principal.userId, request.after?.at ?? null, request.after?.id ?? null, request.limit + 1],
      ),
    );
    const hasMore = rows.length > request.limit;
    const page = rows.slice(0, request.limit);
    const last = page[page.length - 1];
    return {
      data: page.map(toStaffNotification),
      next_cursor: hasMore && last ? encodeNotificationCursor(last.created_cursor, last.id) : null,
      has_more: hasMore,
    };
  }

  async unreadCount(req: Request): Promise<{ count: number }> {
    const principal = requestPrincipal(req);
    if (principal.operatorId === null) return { count: 0 };
    const { rows } = await this.tx.run(principal.operatorId, (client) =>
      client.query<{ n: string }>(
        'SELECT count(*)::text AS n FROM staff_notification WHERE recipient_user_id = $1 AND read_at IS NULL',
        [principal.userId],
      ),
    );
    return { count: Number(rows[0]!.n) };
  }

  /** Dans la transaction idempotente de la requête. */
  async markRead(
    req: Request,
    client: TxClient,
    notificationId: string,
  ): Promise<StaffNotification> {
    const principal = requestPrincipal(req);
    if (principal.operatorId === null) throw notFound();
    const marked = await client.query<{ ok: boolean }>(
      'SELECT staff_notification_mark_read($1, $2) AS ok',
      [principal.userId, notificationId],
    );
    if (!marked.rows[0]?.ok) throw notFound();
    const { rows } = await client.query<NotificationRow>(
      `SELECT ${COLUMNS}
         FROM staff_notification n JOIN event e ON e.id = n.event_id
        WHERE n.id = $1 AND n.recipient_user_id = $2`,
      [notificationId, principal.userId],
    );
    if (!rows[0]) throw notFound();
    return toStaffNotification(rows[0]);
  }
}
