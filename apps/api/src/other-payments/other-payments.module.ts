// Achats « Autre » sans ligne de relevé et pertes à deux (mission RS, WP10 ; mission PE, WP04).
// Importé par AppModule (API publique seule). `ApprovalModule` est global.
import { Module } from '@nestjs/common';
import { ConfigResolverModule } from '../configuration/config-resolver.module';
import { TenantModule } from '../organization/tenant/tenant.module';
import { OtherPaymentGapsController } from './other-payment-gaps.controller';
import { OtherPaymentGapsService } from './other-payment-gaps.service';
import { OtherPaymentLossActions } from './other-payment-loss-action';
import { OtherPaymentGroupLossActions } from './other-payment-group-loss-action';
import { OtherPaymentLossCancellationActions } from './other-payment-loss-cancellation-action';
import { OtherPaymentLossController } from './other-payment-loss.controller';
import { OtherPaymentLossRefusals } from './other-payment-loss-refusals';
import { OtherPaymentLossesService } from './other-payment-losses.service';

@Module({
  imports: [ConfigResolverModule, TenantModule],
  controllers: [OtherPaymentGapsController, OtherPaymentLossController],
  providers: [
    OtherPaymentGapsService,
    OtherPaymentLossesService,
    OtherPaymentLossActions,
    OtherPaymentGroupLossActions,
    OtherPaymentLossCancellationActions,
    OtherPaymentLossRefusals,
  ],
})
export class OtherPaymentsModule {}
