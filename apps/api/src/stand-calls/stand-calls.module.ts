// Appels des stands (mission 14i, lot WP03) : routes du terminal et du personnel. Importé par AppModule.
import { Module } from '@nestjs/common';
import { TenantModule } from '../organization/tenant/tenant.module';
import { StandCallsController } from './stand-calls.controller';
import { StandCallsService } from './stand-calls.service';
import { TerminalStandCallsController } from './terminal-stand-calls.controller';

@Module({
  imports: [TenantModule],
  controllers: [TerminalStandCallsController, StandCallsController],
  providers: [StandCallsService],
})
export class StandCallsModule {}
