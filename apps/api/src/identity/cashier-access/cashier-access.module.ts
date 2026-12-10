// Code d'activation du caissier (mission 14m WP09 ; ORG-12). La clé de l'empreinte est lue ici : en production, son
// absence (ou une clé de test) fait refuser le démarrage du processus qui charge ce module (API publique).
import { Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../config/config';
import { TenantModule } from '../../organization/tenant/tenant.module';
import { CashierAccessController } from './cashier-access.controller';
import { CashierAccessService } from './cashier-access.service';
import { CASHIER_CODE_KEY, cashierCodeKey } from './cashier-code';

@Module({
  imports: [TenantModule],
  controllers: [CashierAccessController],
  providers: [
    CashierAccessService,
    {
      provide: CASHIER_CODE_KEY,
      inject: [APP_CONFIG],
      useFactory: (config: Pick<AppConfig, 'production'>) =>
        cashierCodeKey(process.env, config.production),
    },
  ],
})
export class CashierAccessModule {}
