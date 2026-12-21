// Graphes d'un événement (mission 14o, ADR-409). Lecture seule.
import { Module } from '@nestjs/common';
import { EventChartsController } from './event-charts.controller';
import { EventChartsService } from './event-charts.service';

@Module({
  controllers: [EventChartsController],
  providers: [EventChartsService],
})
export class EventChartsModule {}
