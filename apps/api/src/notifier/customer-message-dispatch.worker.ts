// Travailleur `customer-message-dispatch` du processus `notifier` (mission RE, WP06 ; ADR-475,
// ADR-476). Un tour : `ops_claim_customer_messages` (bail de 2 minutes, 5 essais au plus par canal),
// puis envoi WhatsApp ou SMS et `ops_finish_customer_message`, qui décide du passage au SMS.
// Livraison « au moins une fois » : une réponse perdue ou un arrêt entre l'envoi et le marquage
// renvoie le message (doublon rare accepté par le porteur). Échec définitif : une ligne ALERT sans
// numéro ni texte. Ni TenantTx ni PlatformTx ; aucun envoi ne touche l'argent.
// A FAIRE RELIRE PAR UNE PERSONNE (numéros de téléphone, ouverture des secrets scellés).
import { hostname } from 'node:os';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import {
  PLATFORM_SMS_SENDER,
  SMS_SENDER,
  type PlatformSmsSender,
  type SmsSender,
} from '../operator-settings/sms/sms-sender.port';
import { SmsVault } from '../operator-settings/sms/sms-vault';
import { WorkerRegistry, type ProcessWorker } from '../processes/worker';
import {
  WHATSAPP_NOTIFIER,
  type WhatsAppNotificationSender,
} from '../whatsapp/whatsapp-notification-sender';
import { correctionSms, correctionTemplateParts } from './customer-messages';
import {
  CustomerMessagesRepository,
  type CustomerMessageJob,
} from './customer-messages.repository';
import type { DeliveryFailureCode } from './deliveries.repository';
import { deliverSms } from './sms-delivery';

export const CUSTOMER_MESSAGE_CLAIM_LIMIT = 20;

type Outcome = { status: 'SENT' } | { status: 'SKIPPED' | 'FAILED'; code: DeliveryFailureCode };

/** Ligne d'alerte d'un échec définitif : identifiant de la file, canal et code fermés seulement. */
function alertFinalFailure(id: string, channel: string, code: string): void {
  console.error(
    JSON.stringify({ level: 'ALERT', event: 'CUSTOMER_MESSAGE_FAILED', id, channel, code }),
  );
}

@Injectable()
export class CustomerMessageDispatchWorker implements ProcessWorker, OnModuleInit {
  readonly name = 'customer-message-dispatch';
  private readonly workerId = `notifier-${hostname()}-${process.pid}`.slice(0, 64);
  private unrecorded = 0;

  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly messages: CustomerMessagesRepository,
    private readonly smsVault: SmsVault,
    @Inject(SMS_SENDER) private readonly sms: SmsSender,
    @Inject(PLATFORM_SMS_SENDER) private readonly platformSms: PlatformSmsSender,
    @Inject(WHATSAPP_NOTIFIER) private readonly whatsapp: WhatsAppNotificationSender,
  ) {}

  onModuleInit(): void {
    this.moduleRef.get(WorkerRegistry, { strict: false }).register(this);
  }

  async runOnce(): Promise<number> {
    this.unrecorded = 0;
    const jobs = await this.messages.claim(this.workerId, CUSTOMER_MESSAGE_CLAIM_LIMIT);
    for (const job of jobs) {
      const { message_id: id, channel } = job;
      if (job.final_failure) {
        alertFinalFailure(id, channel, 'TIMEOUT');
        continue;
      }
      const outcome = await this.deliver(job);
      const code = outcome.status === 'SENT' ? null : outcome.code;
      try {
        const state = await this.messages.finish(id, outcome.status, code, channel);
        if (state === 'FAILED') alertFinalFailure(id, channel, code ?? 'UNKNOWN');
      } catch {
        // Le bail expirera : l'envoi sera repris. Aucun détail n'est journalisé.
        this.unrecorded += 1;
        console.error(JSON.stringify({ level: 'ALERT', event: 'NOTIFIER_FINISH_FAILED' }));
      }
    }
    return jobs.length;
  }

  alarm(): number {
    return this.unrecorded > 0 ? 2 : 0;
  }

  describe(): Promise<string[]> {
    return Promise.resolve([
      `${this.name} : envoi des messages aux festivaliers par WhatsApp ou SMS (ops_claim_customer_messages, ops_finish_customer_message)`,
    ]);
  }

  /** Jamais d'exception : toute panne devient un code fermé. */
  private async deliver(job: CustomerMessageJob): Promise<Outcome> {
    try {
      if (job.recipient_phone === null || job.event_name === null || job.minor_units === null)
        return { status: 'SKIPPED', code: 'NO_RECIPIENT' };
      const source = {
        ...job,
        event_name: job.event_name,
        minor_units: job.minor_units,
      };
      if (job.channel === 'WHATSAPP') {
        if (!this.whatsapp.isCorrectionConfigured())
          return { status: 'SKIPPED', code: 'NOT_CONFIGURED' };
        const result = await this.whatsapp.sendCorrection({
          to: job.recipient_phone,
          ...correctionTemplateParts(source),
        });
        return result.ok ? { status: 'SENT' } : { status: 'FAILED', code: result.code };
      }
      return await deliverSms(
        { vault: this.smsVault, sms: this.sms, platformSms: this.platformSms },
        {
          operatorId: job.operator_id,
          account: job.sms_account,
          to: job.recipient_phone,
          text: correctionSms(source),
        },
      );
    } catch {
      return { status: 'FAILED', code: 'UNKNOWN' };
    }
  }
}
