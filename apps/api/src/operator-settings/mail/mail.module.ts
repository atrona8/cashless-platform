// Fournisseur de l'envoi d'e-mails (WP05) : faux par défaut (développement et essais), réel seulement avec
// `MAIL_SMTP_REAL=1`. En production, le faux est refusé au démarrage (`assertProcessIsSafe`, nom « l’envoi des
// e-mails d’essai ») et le réel aussi tant que `mail.smtp` n'a pas d'essai consigné (liste vide). Le contrôleur et le
// service de l'essai sont déclarés par `OperatorSettingsModule` (ils ont besoin du coffre SMTP : pas de cycle).
import { Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../config/config';
import { FakeMailSender } from './fake-mail-sender';
import { MAIL_SENDER, type MailSender } from './mail-sender.port';
import { SMTP_HOST_RESOLVER, systemResolver } from './smtp-host-guard';
import { SmtpMailSender } from './smtp-mail-sender';

@Module({
  providers: [
    {
      provide: MAIL_SENDER,
      inject: [APP_CONFIG],
      useFactory: (config: Pick<AppConfig, 'mailSmtpReal'>): MailSender =>
        config.mailSmtpReal ? new SmtpMailSender() : new FakeMailSender(),
    },
    { provide: SMTP_HOST_RESOLVER, useValue: systemResolver },
  ],
  exports: [MAIL_SENDER, SMTP_HOST_RESOLVER],
})
export class MailModule {}
