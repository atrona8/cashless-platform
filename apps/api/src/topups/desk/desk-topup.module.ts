// Achat d'UV au guichet, espèces ou « Autre » (mission 6 puis RS WP08). Importé par AppModule (API publique seule).
import { Module } from '@nestjs/common';
import { ConfigResolverModule } from '../../configuration/config-resolver.module';
import { ConfigurationCoreModule } from '../../configuration/configuration-core.module';
import { LifecycleModule } from '../../media/lifecycle/lifecycle.module';
import { TapsModule } from '../../media/taps/taps.module';
import { TenantModule } from '../../organization/tenant/tenant.module';
import { PaymentsModule } from '../../payments/payments.module';
import { ReceiptsModule } from '../../receipts/receipts.module';
import { DeskTopupController } from './desk-topup.controller';
import { DeskTopupService } from './desk-topup.service';

@Module({
  imports: [
    LifecycleModule,
    TapsModule,
    PaymentsModule,
    ConfigResolverModule,
    ConfigurationCoreModule,
    TenantModule,
    ReceiptsModule,
  ],
  controllers: [DeskTopupController],
  providers: [DeskTopupService],
})
export class DeskTopupModule {}
