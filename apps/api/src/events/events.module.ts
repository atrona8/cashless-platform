// Événements (mission configuration-parties-evenements, WP09) : création avec grand livre, lecture, modification,
// configuration résolue, et les deux actions à deux de modification d'un événement en service. Les participations
// (sous-module) et les statuts (events/status/, déclarés ici car ils s'appuient sur EventsService) le complètent.
import { Module } from '@nestjs/common';
import { TenantModule } from '../organization/tenant/tenant.module';
import { EventApprovalActions } from './event-approval-actions';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { MerchantEventsController } from './merchant-events/merchant-events.controller';
import { MerchantEventsService } from './merchant-events/merchant-events.service';
import { ParticipationsModule } from './participations/participations.module';
import { ClosingActions } from './status/closing-actions';
import { GoLiveAction } from './status/go-live-action';
import { StatusController } from './status/status.controller';
import { StatusService } from './status/status.service';

@Module({
  imports: [TenantModule, ParticipationsModule],
  controllers: [EventsController, StatusController, MerchantEventsController],
  providers: [
    EventsService,
    MerchantEventsService,
    EventApprovalActions,
    StatusService,
    GoLiveAction,
    ClosingActions,
  ],
  exports: [EventsService],
})
export class EventsModule {}
