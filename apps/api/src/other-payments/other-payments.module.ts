// Achats « Autre » sans ligne de relevé et perte confirmée à deux (mission RS, WP10 ; ADR-351).
// Importé par AppModule (API publique seule). `ApprovalModule` est global.
import { Module } from '@nestjs/common';
import { ConfigResolverModule } from '../configuration/config-resolver.module';
import { TenantModule } from '../organization/tenant/tenant.module';
import { OtherPaymentGapsController } from './other-payment-gaps.controller';
import { OtherPaymentGapsService } from './other-payment-gaps.service';
import { OtherPaymentLossActions } from './other-payment-loss-action';
import { OtherPaymentLossController } from './other-payment-loss.controller';

@Module({
  imports: [ConfigResolverModule, TenantModule],
  controllers: [OtherPaymentGapsController, OtherPaymentLossController],
  providers: [OtherPaymentGapsService, OtherPaymentLossActions],
})
export class OtherPaymentsModule {}
