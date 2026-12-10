// Notifications du personnel (mission 14m, WP05 ; COM-08) : `GET /staff/me/notifications`,
// `GET /staff/me/notifications/unread-count`, `POST /staff/me/notifications/{notification_id}/read`. Tout le personnel
// du back-office (jeton du personnel exigé par la garde d'authentification globale), chacun pour SES notifications.
// Marquage : clé d'idempotence `bo:` (`plt:` pour la plateforme, qui n'a aucune notification : 404).
import { Controller, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import { isPlatformPerson } from '../idempotency/platform-person';
import { isUuid, notFound } from '../organization/platform/platform.dto';
import { NotificationsService } from './notifications.service';

const markScope = (req: Request): string => (isPlatformPerson(req) ? 'plt:' : 'bo:');

@Controller('staff/me/notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@Req() req: Request, @Query('cursor') cursor?: string, @Query('limit') limit?: string) {
    return this.notifications.list(req, { cursor, limit });
  }

  // Avant `:notification_id/read` : chemin fixe d'abord.
  @Get('unread-count')
  unreadCount(@Req() req: Request) {
    return this.notifications.unreadCount(req);
  }

  @Post(':notification_id/read')
  @HttpCode(200)
  @Idempotent({ scope: markScope, platform: 'principal' })
  markRead(
    @Req() req: Request,
    @Param('notification_id') notificationId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    return tx.run((client) => {
      if (!isUuid(notificationId)) throw notFound();
      return this.notifications.markRead(req, client, notificationId);
    });
  }
}
