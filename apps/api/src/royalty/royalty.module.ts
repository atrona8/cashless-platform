// Redevance de la plateforme (mission 14i, WP04) : lignes, transitions, délai de contestation. Aucune écriture au
// grand livre (ADR-328). `PlatformModule` fournit `PlatformAccess` ; `TenantModule` fournit `TenantAccess`.
import { Module } from '@nestjs/common';
import { PlatformModule } from '../organization/platform/platform.module';
import { TenantModule } from '../organization/tenant/tenant.module';
import { RoyaltyContestDelayController, RoyaltyController } from './royalty.controller';
import { RoyaltyService } from './royalty.service';

@Module({
  imports: [PlatformModule, TenantModule],
  controllers: [RoyaltyController, RoyaltyContestDelayController],
  providers: [RoyaltyService],
})
export class RoyaltyModule {}
