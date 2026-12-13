// Statistiques du public d'un événement (mission K, WP08).
import { Module } from '@nestjs/common';
import { TenantModule } from '../../organization/tenant/tenant.module';
import { AudienceStatsController } from './audience-stats.controller';
import { AudienceStatsService } from './audience-stats.service';

@Module({
  imports: [TenantModule],
  controllers: [AudienceStatsController],
  providers: [AudienceStatsService],
})
export class AudienceStatsModule {}
