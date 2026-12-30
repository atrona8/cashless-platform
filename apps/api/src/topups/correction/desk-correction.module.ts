// Correction ou annulation d'une recharge en espèces (mission RE, lot WP04). Importé par AppModule.
import { Module } from '@nestjs/common';
import { ConfigResolverModule } from '../../configuration/config-resolver.module';
import { LifecycleModule } from '../../media/lifecycle/lifecycle.module';
import { TapsModule } from '../../media/taps/taps.module';
import { PaymentsModule } from '../../payments/payments.module';
import { DeskCorrectionController } from './desk-correction.controller';
import { DeskCorrectionService } from './desk-correction.service';

@Module({
  imports: [LifecycleModule, TapsModule, PaymentsModule, ConfigResolverModule],
  controllers: [DeskCorrectionController],
  providers: [DeskCorrectionService],
})
export class DeskCorrectionModule {}
