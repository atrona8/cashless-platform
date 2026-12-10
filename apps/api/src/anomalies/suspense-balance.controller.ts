// `GET /events/{event_id}/suspense-balance` (`getEventSuspenseBalance`, mission 14m, WP08). Rôles : OPERATOR_ADMIN,
// ORGANIZER_ADMIN (portée contrôlée par le service : 404 hors périmètre). Le prestataire est celui de la personne.
import { Controller, Get, Param, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { Role } from '../identity/principal';
import { requireUuid } from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { SuspenseBalanceService } from './suspense-balance.service';

const READERS: readonly Role[] = ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN'];

@Controller()
export class SuspenseBalanceController {
  constructor(
    private readonly access: TenantAccess,
    private readonly suspense: SuspenseBalanceService,
  ) {}

  @Get('events/:event_id/suspense-balance')
  read(@Req() req: Request, @Param('event_id') eventId: string) {
    const actor = this.access.actor(req, READERS);
    const id = requireUuid(eventId);
    return this.access.read(actor, (client) => this.suspense.balance(client, actor, id));
  }
}
