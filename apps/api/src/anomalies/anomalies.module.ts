// Anomalies du back-office (mission routes-backoffice, WP07) et solde du compte d'attente (14m, WP08).
// Inscrit dans `AppModule`.
import { Module } from '@nestjs/common';
import { TenantModule } from '../organization/tenant/tenant.module';
import { AnomaliesController } from './anomalies.controller';
import { AnomaliesService } from './anomalies.service';
import { SuspenseBalanceController } from './suspense-balance.controller';
import { SuspenseBalanceService } from './suspense-balance.service';

@Module({
  imports: [TenantModule],
  controllers: [AnomaliesController, SuspenseBalanceController],
  providers: [AnomaliesService, SuspenseBalanceService],
})
export class AnomaliesModule {}
