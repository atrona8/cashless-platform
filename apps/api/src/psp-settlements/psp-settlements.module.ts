// Virements PSP vers la banque (mission MU, WP10). Importé par AppModule (API publique seule) ;
// `ApprovalModule` est global.
import { Module } from '@nestjs/common';
import { ConfigResolverModule } from '../configuration/config-resolver.module';
import { PlatformModule } from '../organization/platform/platform.module';
import { TenantModule } from '../organization/tenant/tenant.module';
import { PayoutTargets } from '../payouts/payout-target';
import { PspSettlementActions } from './psp-settlement-action';
import { PspSettlementListService } from './psp-settlement-list.service';
import { PspSettlementReadGuard, PspSettlementWriteGuard } from './psp-settlement-target';
import { PspSettlementController } from './psp-settlement.controller';

@Module({
  imports: [ConfigResolverModule, TenantModule, PlatformModule],
  controllers: [PspSettlementController],
  providers: [
    PayoutTargets,
    PspSettlementActions,
    PspSettlementListService,
    PspSettlementReadGuard,
    PspSettlementWriteGuard,
  ],
})
export class PspSettlementsModule {}
