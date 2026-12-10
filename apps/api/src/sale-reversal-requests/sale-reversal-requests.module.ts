// Demandes d'annulation hors délai (mission 14m, lot WP03) : routes du terminal et du personnel. Importé par AppModule.
import { Module } from '@nestjs/common';
import { ConfigResolverModule } from '../configuration/config-resolver.module';
import { TenantModule } from '../organization/tenant/tenant.module';
import { VendorsModule } from '../vendors/vendors.module';
import { SaleReversalRequestsController } from './sale-reversal-requests.controller';
import { SaleReversalRequestsService } from './sale-reversal-requests.service';
import { TerminalSaleReversalRequestsController } from './terminal-sale-reversal-requests.controller';

@Module({
  imports: [ConfigResolverModule, TenantModule, VendorsModule],
  controllers: [TerminalSaleReversalRequestsController, SaleReversalRequestsController],
  providers: [SaleReversalRequestsService],
})
export class SaleReversalRequestsModule {}
