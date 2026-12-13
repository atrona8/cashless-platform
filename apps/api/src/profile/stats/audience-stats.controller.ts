// `GET /events/{event_id}/audience-stats` (`getEventAudienceStats`) : `ORGANIZER_ADMIN` de
// l'organisateur de l'événement et `OPERATOR_ADMIN` du prestataire (ADR-355). Prestataire de la
// personne ; autre prestataire : 404.
import { Controller, Get, Header, Param, Req } from '@nestjs/common';
import type { Request } from 'express';
import { requireUuid } from '../../organization/platform/platform.dto';
import { TenantAccess } from '../../organization/tenant/tenant-access';
import { AudienceStatsService } from './audience-stats.service';

@Controller('events')
export class AudienceStatsController {
  constructor(
    private readonly access: TenantAccess,
    private readonly stats: AudienceStatsService,
  ) {}

  @Get(':event_id/audience-stats')
  @Header('Cache-Control', 'no-store')
  read(@Req() req: Request, @Param('event_id') eventId: string) {
    const actor = this.access.actor(req, ['ORGANIZER_ADMIN', 'OPERATOR_ADMIN']);
    const id = requireUuid(eventId);
    return this.access.read(actor, (client) => this.stats.read(client, actor, id));
  }
}
