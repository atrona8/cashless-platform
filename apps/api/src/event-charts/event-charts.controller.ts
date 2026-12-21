// `GET /events/{event_id}/charts/…` (mission 14o, ADR-409) : totaux des graphes d'un événement. Jeton du personnel seul
// (garde globale) ; rôles et portée contrôlés par le service, portée dans la requête SQL. Aucune écriture.
import { Controller, Get, Header, Param, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { ActivityQuery, PeriodQuery } from './event-charts.dto';
import { EventChartsService } from './event-charts.service';

@Controller('events/:event_id/charts')
export class EventChartsController {
  constructor(private readonly charts: EventChartsService) {}

  @Get('activity')
  @Header('Cache-Control', 'no-store')
  activity(@Req() req: Request, @Param('event_id') eventId: string, @Query() query: ActivityQuery) {
    return this.charts.activity(req, eventId, query);
  }

  @Get('rankings')
  @Header('Cache-Control', 'no-store')
  rankings(@Req() req: Request, @Param('event_id') eventId: string, @Query() query: PeriodQuery) {
    return this.charts.rankings(req, eventId, query);
  }

  @Get('topups')
  @Header('Cache-Control', 'no-store')
  topups(@Req() req: Request, @Param('event_id') eventId: string, @Query() query: PeriodQuery) {
    return this.charts.topups(req, eventId, query);
  }

  @Get('field')
  @Header('Cache-Control', 'no-store')
  field(@Req() req: Request, @Param('event_id') eventId: string, @Query() query: PeriodQuery) {
    return this.charts.field(req, eventId, query);
  }
}
