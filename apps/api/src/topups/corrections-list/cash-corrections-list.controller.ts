// `GET /events/{event_id}/cash-topup-corrections` (`listCashTopupCorrections`, mission RE, lot WP07) :
// `SUPERVISOR` et `ORGANIZER_ADMIN` seulement (403 pour tout autre rôle) ; la portée de l'événement est jugée
// par le service (404).
import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { MANAGER_ROLES } from '../../cash-sessions/cash-session-read.service';
import { requireUuid } from '../../organization/platform/platform.dto';
import { TenantAccess } from '../../organization/tenant/tenant-access';
import { CashCorrectionsListService, parseCorrectionList } from './cash-corrections-list.service';

@Controller('events')
export class CashCorrectionsListController {
  constructor(
    private readonly access: TenantAccess,
    private readonly corrections: CashCorrectionsListService,
  ) {}

  @Get(':event_id/cash-topup-corrections')
  list(
    @Req() req: Request,
    @Param('event_id') eventId: string,
    @Query() query: Record<string, unknown>,
  ) {
    const actor = this.access.actor(req, MANAGER_ROLES);
    const event = requireUuid(eventId);
    const request = parseCorrectionList(query);
    return this.access.read(actor, (client) =>
      this.corrections.list(client, actor, event, request),
    );
  }
}
