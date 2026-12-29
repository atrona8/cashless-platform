// Travailleur `notification-dispatch` du processus `notifier` (mission 14m, WP07 ; COM-08, research R3, ADR-335).
// Un tour : `ops_claim_deliveries` (bail de 2 minutes, 5 essais au plus, `FOR UPDATE SKIP LOCKED` en base), puis pour
// chaque livraison, SEPAREMENT (un canal en échec n'arrête jamais l'autre) : ouverture du secret scellé, envoi,
// `ops_finish_delivery`. Livraison « au moins une fois » : un plantage entre l'envoi et le marquage renvoie le message
// (point ouvert, plan.md). Ni TenantTx ni PlatformTx ni `kms/` ; aucun secret, texte de message ni texte de
// fournisseur dans les journaux : seul un code fermé est inscrit en base.
// A FAIRE RELIRE PAR UNE PERSONNE (ouverture des secrets scellés hors de l'API).
import { hostname } from 'node:os';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { APP_CONFIG, type AppConfig } from '../config/config';
import {
  MAIL_SENDER,
  type FailureCode,
  type MailSender,
} from '../operator-settings/mail/mail-sender.port';
import {
  resolveAllowedSmtpAddress,
  SMTP_HOST_RESOLVER,
  SmtpHostUnresolvableError,
  type HostResolver,
} from '../operator-settings/mail/smtp-host-guard';
import {
  PLATFORM_SMS_SENDER,
  SMS_PROVIDERS,
  SMS_SENDER,
  type PlatformSmsSender,
  type SmsFailureCode,
  type SmsProvider,
  type SmsSender,
} from '../operator-settings/sms/sms-sender.port';
import { SmsVault } from '../operator-settings/sms/sms-vault';
import { SmtpVault } from '../operator-settings/smtp-vault';
import { WorkerRegistry, type ProcessWorker } from '../processes/worker';
import {
  DeliveriesRepository,
  type DeliveryFailureCode,
  type DeliveryJob,
} from './deliveries.repository';
import {
  WHATSAPP_NOTIFIER,
  type WhatsAppNotificationSender,
} from '../whatsapp/whatsapp-notification-sender';
import { backOfficeBase, buildMessage, whatsappParts } from './messages';

export const CLAIM_LIMIT = 20;

type Outcome = { status: 'SENT' } | { status: 'SKIPPED' | 'FAILED'; code: DeliveryFailureCode };

const MAIL_CODES: Record<FailureCode, DeliveryFailureCode> = {
  AUTH_FAILED: 'SMTP_ERROR',
  CONNECTION_FAILED: 'SMTP_ERROR',
  TLS_REQUIRED: 'SMTP_ERROR',
  TIMEOUT: 'TIMEOUT',
  ADDRESS_REFUSED: 'REJECTED',
};

const SMS_CODES: Record<SmsFailureCode, DeliveryFailureCode> = {
  AUTH_FAILED: 'SMS_ERROR',
  CONNECTION_FAILED: 'SMS_ERROR',
  TIMEOUT: 'TIMEOUT',
  SENDER_REFUSED: 'REJECTED',
  RECIPIENT_REFUSED: 'REJECTED',
};

@Injectable()
export class NotificationDispatchWorker implements ProcessWorker, OnModuleInit {
  readonly name = 'notification-dispatch';
  private readonly workerId = `notifier-${hostname()}-${process.pid}`.slice(0, 64);
  private readonly base: string | null;
  private unrecorded = 0;

  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly deliveries: DeliveriesRepository,
    private readonly smtpVault: SmtpVault,
    private readonly smsVault: SmsVault,
    @Inject(MAIL_SENDER) private readonly mail: MailSender,
    @Inject(SMS_SENDER) private readonly sms: SmsSender,
    @Inject(PLATFORM_SMS_SENDER) private readonly platformSms: PlatformSmsSender,
    @Inject(WHATSAPP_NOTIFIER) private readonly whatsapp: WhatsAppNotificationSender,
    @Inject(SMTP_HOST_RESOLVER) private readonly resolver: HostResolver,
    @Inject(APP_CONFIG) config: Pick<AppConfig, 'production'>,
  ) {
    this.base = backOfficeBase(process.env.NOTIFIER_BACKOFFICE_URL, config.production);
  }

  onModuleInit(): void {
    this.moduleRef.get(WorkerRegistry, { strict: false }).register(this);
  }

  /** Un passage ; rend le nombre de livraisons prises (le registre repasse tant qu'il y en a). */
  async runOnce(): Promise<number> {
    this.unrecorded = 0;
    const jobs = await this.deliveries.claim(this.workerId, CLAIM_LIMIT);
    for (const job of jobs) {
      const outcome = await this.deliver(job);
      try {
        await this.deliveries.finish(
          job.delivery_id,
          outcome.status,
          outcome.status === 'SENT' ? null : outcome.code,
        );
      } catch {
        // Le bail expirera : la livraison sera reprise. Aucun détail n'est journalisé.
        this.unrecorded += 1;
        console.error(JSON.stringify({ level: 'ALERT', event: 'NOTIFIER_FINISH_FAILED' }));
      }
    }
    return jobs.length;
  }

  /** Alarme (2) tant que le dernier tour n'a pas pu enregistrer une issue. */
  alarm(): number {
    return this.unrecorded > 0 ? 2 : 0;
  }

  describe(): Promise<string[]> {
    return Promise.resolve([
      `${this.name} : envoi des e-mails, SMS et messages WhatsApp des notifications (ops_claim_deliveries, ops_finish_delivery)`,
    ]);
  }

  /** Jamais d'exception : toute panne devient un code fermé. */
  private async deliver(job: DeliveryJob): Promise<Outcome> {
    try {
      if (job.channel === 'EMAIL') return await this.sendEmail(job);
      if (job.channel === 'WHATSAPP') return await this.sendWhatsApp(job);
      return await this.sendSms(job);
    } catch {
      return { status: 'FAILED', code: 'UNKNOWN' };
    }
  }

  private async sendEmail(job: DeliveryJob): Promise<Outcome> {
    const settings = job.smtp_settings;
    if (settings === null || job.recipient_email === null)
      return { status: 'SKIPPED', code: settings === null ? 'NOT_CONFIGURED' : 'NO_RECIPIENT' };
    // La garde anti-SSRF passe AVANT l'ouverture du mot de passe : un hôte refusé n'ouvre rien et n'envoie rien.
    let ip: string;
    try {
      ip = await resolveAllowedSmtpAddress(settings.smtp_host, this.resolver);
    } catch (error) {
      return {
        status: 'FAILED',
        code: error instanceof SmtpHostUnresolvableError ? 'SMTP_ERROR' : 'REJECTED',
      };
    }
    let password: Buffer;
    try {
      password = this.smtpVault.openSmtpPassword(job.operator_id, settings.password_sealed);
    } catch {
      return { status: 'FAILED', code: 'SECRET_UNAVAILABLE' };
    }
    const message = buildMessage(job, this.base);
    try {
      const result = await this.mail.sendMessage({
        host: settings.smtp_host,
        ip,
        port: settings.smtp_port,
        username: settings.smtp_username,
        password,
        from: settings.from_address,
        displayName: settings.display_name,
        to: job.recipient_email,
        subject: message.subject,
        text: message.text,
      });
      return result.ok ? { status: 'SENT' } : { status: 'FAILED', code: MAIL_CODES[result.code] };
    } finally {
      password.fill(0);
    }
  }

  /** Compte unique de la plateforme (variables d'environnement) : rien à ouvrir, aucun secret du prestataire. */
  private async sendWhatsApp(job: DeliveryJob): Promise<Outcome> {
    if (!this.whatsapp.isConfigured()) return { status: 'SKIPPED', code: 'NOT_CONFIGURED' };
    if (job.recipient_phone === null) return { status: 'SKIPPED', code: 'NO_RECIPIENT' };
    const result = await this.whatsapp.send({ to: job.recipient_phone, ...whatsappParts(job) });
    return result.ok ? { status: 'SENT' } : { status: 'FAILED', code: result.code };
  }

  private async sendSms(job: DeliveryJob): Promise<Outcome> {
    const account = job.sms_account;
    if (job.recipient_phone === null) return { status: 'SKIPPED', code: 'NO_RECIPIENT' };
    // Aucun compte du prestataire utilisable : compte de la plateforme (ADR-288, ADR-434). Un compte du
    // prestataire en panne ne bascule jamais ici : il est rendu par la base et tenu pour le sien.
    if (account === null) {
      const sent = await this.platformSms.send({
        to: job.recipient_phone,
        text: buildMessage(job, this.base).sms,
      });
      return sent.ok ? { status: 'SENT' } : { status: 'FAILED', code: SMS_CODES[sent.code] };
    }
    if (!(SMS_PROVIDERS as readonly string[]).includes(account.provider))
      return { status: 'FAILED', code: 'NOT_CONFIGURED' };
    let secret: Buffer;
    try {
      secret = this.smsVault.openSmsSecret(job.operator_id, account.secret_sealed);
    } catch {
      return { status: 'FAILED', code: 'SECRET_UNAVAILABLE' };
    }
    const message = buildMessage(job, this.base);
    try {
      const result = await this.sms.send({
        provider: account.provider as SmsProvider,
        senderId: account.sender_id,
        secret,
        to: job.recipient_phone,
        text: message.sms,
      });
      return result.ok ? { status: 'SENT' } : { status: 'FAILED', code: SMS_CODES[result.code] };
    } finally {
      secret.fill(0);
    }
  }
}
