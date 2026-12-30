// `/me/notifications` (mission RE, WP06 ; ADR-476) : liste, nombre de non lues, marquage. Jeton
// festivalier seulement ; le compte vient du jeton, aucun paramètre ne le désigne.
import { Controller, Get, Header, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { CustomerAuth } from '../customer-identity/customer.guard';
import { requestCustomer } from '../customer-identity/customer-identity.port';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import { localeFromHeader } from '../notifier/customer-messages';
import { isUuid, notFound } from '../organization/platform/platform.dto';
import { MyNotificationsService } from './my-notifications.service';

const scope = (req: Request): string => `app:${requestCustomer(req).customerId}:`;

@Controller('me/notifications')
export class MyNotificationsController {
  constructor(private readonly notifications: MyNotificationsService) {}

  @Get()
  @CustomerAuth()
  @Header('Cache-Control', 'no-store')
  list(@Req() req: Request, @Query('cursor') cursor?: string, @Query('limit') limit?: string) {
    return this.notifications.list(
      requestCustomer(req),
      { cursor, limit },
      localeFromHeader(req.header('Accept-Language')),
    );
  }

  // Avant `:notification_id/read` : chemin fixe d'abord.
  @Get('unread-count')
  @CustomerAuth()
  unreadCount(@Req() req: Request) {
    return this.notifications.unreadCount(requestCustomer(req));
  }

  @Post(':notification_id/read')
  @HttpCode(200)
  @CustomerAuth()
  @Idempotent({ scope })
  markRead(
    @Req() req: Request,
    @Param('notification_id') notificationId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const customer = requestCustomer(req);
    const locale = localeFromHeader(req.header('Accept-Language'));
    return tx.run((client) => {
      if (!isUuid(notificationId)) throw notFound();
      return this.notifications.markRead(client, customer, notificationId, locale);
    });
  }
}
