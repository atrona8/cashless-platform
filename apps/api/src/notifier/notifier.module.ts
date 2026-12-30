// Travailleur d'envoi et ses ports (mission 14m, WP07 ; COM-08, ADR-335). Ports : `MAIL_SENDER` (MailModule : faux par
// défaut, réel avec `MAIL_SMTP_REAL=1`), `SMS_SENDER` (faux seul : aucun fournisseur réel dans le dépôt), coffres SMTP
// et SMS (anneau `SMTP_KEYRING` copié dans ce processus : écart accepté, ADR-335). Le module SMS de l'API (contrôleur,
// PlatformTx) n'est PAS importé : seuls le port, le faux et le coffre, sans accès à la plateforme. Les deux faux sont
// refusés en production par `assertProcessIsSafe`. Mission W : `WhatsAppModule` (client de l'API Cloud, sans accès à la
// base) fournit le canal WhatsApp ; faux hors production par défaut, réel refusé en production sans essai consigné.
// Mission RE : alertes sur le téléphone (`push-sender.factory`) ; faux hors production, éteint en production sans clés.
import { Module } from '@nestjs/common';
import { MailModule } from '../operator-settings/mail/mail.module';
import { FakePlatformSmsSender, FakeSmsSender } from '../operator-settings/sms/fake-sms-sender';
import { PLATFORM_SMS_SENDER, SMS_SENDER } from '../operator-settings/sms/sms-sender.port';
import { SmsVault } from '../operator-settings/sms/sms-vault';
import { SmtpVault } from '../operator-settings/smtp-vault';
import { CustomerMessageDispatchWorker } from './customer-message-dispatch.worker';
import { CustomerMessagesRepository } from './customer-messages.repository';
import { CustomerPushDispatchWorker } from './customer-push-dispatch.worker';
import { CustomerPushesRepository } from './customer-pushes.repository';
import { createPushSender } from './push-sender.factory';
import { PUSH_SENDER } from './push-sender.port';
import { APP_CONFIG } from '../config/config';
import { DeliveriesRepository } from './deliveries.repository';
import { WhatsAppModule } from '../whatsapp/whatsapp.module';
import { NotificationDispatchWorker } from './notification-dispatch.worker';

@Module({
  imports: [MailModule, WhatsAppModule],
  providers: [
    DeliveriesRepository,
    SmtpVault,
    SmsVault,
    { provide: SMS_SENDER, useClass: FakeSmsSender },
    { provide: PLATFORM_SMS_SENDER, useClass: FakePlatformSmsSender },
    NotificationDispatchWorker,
    CustomerMessagesRepository,
    CustomerMessageDispatchWorker,
    { provide: PUSH_SENDER, inject: [APP_CONFIG], useFactory: createPushSender },
    CustomerPushesRepository,
    CustomerPushDispatchWorker,
  ],
})
export class NotifierModule {}
