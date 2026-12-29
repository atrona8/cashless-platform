// Compte SMS du prestataire (mission 14m, WP06 ; PLT-09). Fournit le coffre SMS et le port d'envoi `SMS_SENDER` :
// seul le FAUX existe (aucun fournisseur réel dans le dépôt, point ouvert) ; il est refusé au démarrage en production
// par la garde de WP07 (`processes/bootstrap.ts`, libellé « l’envoi des SMS du prestataire »).
import { Module } from '@nestjs/common';
import { PlatformModule } from '../../organization/platform/platform.module';
import { FakeSmsSender } from './fake-sms-sender';
import { SmsAccountController } from './sms-account.controller';
import { SmsAccountRepository } from './sms-account.repository';
import { SmsAccountService } from './sms-account.service';
import { SmsPolicyController } from './sms-policy.controller';
import { SmsPolicyService } from './sms-policy.service';
import { SMS_SENDER } from './sms-sender.port';
import { SmsVault } from './sms-vault';

@Module({
  imports: [PlatformModule],
  controllers: [SmsAccountController, SmsPolicyController],
  providers: [
    SmsAccountService,
    SmsAccountRepository,
    SmsPolicyService,
    SmsVault,
    { provide: SMS_SENDER, useClass: FakeSmsSender },
  ],
  exports: [SmsVault, SMS_SENDER],
})
export class SmsModule {}
