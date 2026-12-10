// Réglages du prestataire (mission 14f, WP04) : compte d'envoi des e-mails. Le coffre SMTP est fourni ici, au seul
// processus public (le module n'est enregistré que dans `app.module.ts`). WP05 y ajoute l'essai d'envoi
// (contrôleur, service, limite, fournisseur `MAIL_SENDER` du `MailModule`).
import { Module } from '@nestjs/common';
import { TenantModule } from '../organization/tenant/tenant.module';
import { EmailSettingsController } from './email-settings.controller';
import { EmailSettingsRepository } from './email-settings.repository';
import { EmailSettingsService } from './email-settings.service';
import { MailModule } from './mail/mail.module';
import { TestEmailController } from './mail/test-email.controller';
import { TestEmailLimiter } from './mail/test-email.limiter';
import { TestEmailRepository } from './mail/test-email.repository';
import { TestEmailService } from './mail/test-email.service';
import { SmsModule } from './sms/sms.module';
import { SmtpVault } from './smtp-vault';

@Module({
  imports: [TenantModule, MailModule, SmsModule],
  controllers: [EmailSettingsController, TestEmailController],
  providers: [
    EmailSettingsService,
    EmailSettingsRepository,
    SmtpVault,
    TestEmailService,
    TestEmailRepository,
    TestEmailLimiter,
  ],
  exports: [SmtpVault, EmailSettingsRepository],
})
export class OperatorSettingsModule {}
