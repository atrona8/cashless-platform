// Liste de notifications du festivalier et jetons de ses téléphones (mission RE, WP06 ; ADR-476 ;
// `listMyNotifications`, `getMyNotificationUnreadCount`, `markMyNotificationRead`,
// `registerMyPushToken`, `deleteMyPushToken`). La portée est TOUJOURS le compte du jeton. La liste
// est lue sous la RLS du prestataire et filtrée sur le compte ; titre et texte composés à la lecture.
// Les écritures passent par les fonctions de la base ; un jeton n'est jamais relu, journalisé ni
// audité.
// A FAIRE RELIRE PAR UNE PERSONNE (données personnelles, jetons de téléphone).
import { Injectable } from '@nestjs/common';
import type { CustomerContext } from '../customer-identity/customer-identity.port';
import { TenantTx, type TxClient } from '../db/tenant-tx';
import {
  encodeNotificationCursor,
  parseNotificationList,
} from '../notifications/notifications.dto';
import { correctionNotice } from '../notifier/customer-messages';
import type { MessageLocale } from '../notifier/messages';
import { notFound } from '../organization/platform/platform.dto';
import type { PushTokenInput } from './push-token.dto';

export interface CustomerNotificationDto {
  id: string;
  kind: 'CASH_TOPUP_CORRECTED' | 'CASH_TOPUP_CANCELLED';
  event_id: string;
  event_name: string;
  old_amount: number;
  new_amount: number | null;
  currency: string;
  title: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

interface NotificationRow {
  id: string;
  kind: CustomerNotificationDto['kind'];
  event_id: string;
  event_name: string;
  old_amount: string;
  new_amount: string | null;
  currency: string;
  minor_units: number;
  created_at: Date;
  created_cursor: string;
  read_at: Date | null;
}

const SELECT = `SELECT n.id, n.kind, n.event_id, e.name AS event_name, n.old_amount::text,
         n.new_amount::text, n.currency, x.exponent::int AS minor_units, n.created_at,
         n.created_at::text AS created_cursor, n.read_at
    FROM customer_notification n
    JOIN event e ON e.id = n.event_id
    JOIN currency_exponent x ON x.code = n.currency`;

function toDto(row: NotificationRow, locale: MessageLocale): CustomerNotificationDto {
  const notice = correctionNotice({ ...row, locale });
  return {
    id: row.id,
    kind: row.kind,
    event_id: row.event_id,
    event_name: row.event_name,
    old_amount: Number(row.old_amount),
    new_amount: row.new_amount === null ? null : Number(row.new_amount),
    currency: row.currency.trim(),
    title: notice.title,
    body: notice.body,
    created_at: row.created_at.toISOString(),
    read_at: row.read_at ? row.read_at.toISOString() : null,
  };
}

@Injectable()
export class MyNotificationsService {
  constructor(private readonly tx: TenantTx) {}

  async list(
    customer: CustomerContext,
    query: { cursor?: string; limit?: string },
    locale: MessageLocale,
  ) {
    const request = parseNotificationList(query);
    const { rows } = await this.tx.run(customer.operatorId, (client) =>
      client.query<NotificationRow>(
        `${SELECT}
          WHERE n.customer_id = $1
            AND ($2::timestamptz IS NULL OR (n.created_at, n.id) < ($2::timestamptz, $3::uuid))
          ORDER BY n.created_at DESC, n.id DESC
          LIMIT $4`,
        [
          customer.customerId,
          request.after?.at ?? null,
          request.after?.id ?? null,
          request.limit + 1,
        ],
      ),
    );
    const hasMore = rows.length > request.limit;
    const page = rows.slice(0, request.limit);
    const last = page[page.length - 1];
    return {
      data: page.map((row) => toDto(row, locale)),
      next_cursor: hasMore && last ? encodeNotificationCursor(last.created_cursor, last.id) : null,
      has_more: hasMore,
    };
  }

  async unreadCount(customer: CustomerContext): Promise<{ count: number }> {
    const { rows } = await this.tx.run(customer.operatorId, (client) =>
      client.query<{ n: string }>(
        `SELECT count(*)::text AS n FROM customer_notification
          WHERE customer_id = $1 AND read_at IS NULL`,
        [customer.customerId],
      ),
    );
    return { count: Number(rows[0]!.n) };
  }

  /** Dans la transaction idempotente. Ligne d'un autre compte ou inconnue : même `404`. */
  async markRead(
    client: TxClient,
    customer: CustomerContext,
    notificationId: string,
    locale: MessageLocale,
  ): Promise<CustomerNotificationDto> {
    const marked = await client.query<{ ok: boolean }>(
      'SELECT customer_notification_mark_read($1, $2) AS ok',
      [customer.customerId, notificationId],
    );
    if (!marked.rows[0]?.ok) throw notFound();
    const { rows } = await client.query<NotificationRow>(
      `${SELECT} WHERE n.id = $1 AND n.customer_id = $2`,
      [notificationId, customer.customerId],
    );
    if (!rows[0]) throw notFound();
    return toDto(rows[0], locale);
  }

  /** Même réponse, que le jeton ait servi ou non à un autre compte. */
  async registerToken(
    client: TxClient,
    customer: CustomerContext,
    installationId: string,
    input: PushTokenInput,
  ): Promise<void> {
    await client.query('SELECT register_customer_push_token($1, $2, $3, $4)', [
      customer.customerId,
      installationId,
      input.platform,
      input.token,
    ]);
  }

  async deleteToken(
    client: TxClient,
    customer: CustomerContext,
    installationId: string,
  ): Promise<void> {
    await client.query('SELECT delete_customer_push_token($1, $2)', [
      customer.customerId,
      installationId,
    ]);
  }
}
