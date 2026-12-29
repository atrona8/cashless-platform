// Anomalies du back-office (mission routes-backoffice, WP07) et solde du compte d'attente (14m, WP08).
// Inscrit dans `AppModule`.
import { Module } from '@nestjs/common';
import { ConfigResolverModule } from '../configuration/config-resolver.module';
import { TenantModule } from '../organization/tenant/tenant.module';
import { AnomaliesController } from './anomalies.controller';
import { AnomaliesService } from './anomalies.service';
import { AnomalyResolutionActions } from './resolution/anomaly-resolution-action';
import { AnomalyResolutionGuard } from './resolution/anomaly-resolution.guard';
import { SuspenseBalanceController } from './suspense-balance.controller';
import { SuspenseBalanceService } from './suspense-balance.service';

@Module({
  imports: [ConfigResolverModule, TenantModule],
  controllers: [AnomaliesController, SuspenseBalanceController],
  providers: [
    AnomaliesService,
    SuspenseBalanceService,
    AnomalyResolutionActions,
    AnomalyResolutionGuard,
  ],
})
export class AnomaliesModule {}
