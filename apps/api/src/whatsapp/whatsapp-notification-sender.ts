// Canal WhatsApp des notifications COM-08 (mission W ; ADR-335) : port du travailleur `notification-dispatch`, un faux
// (essais et développement) et l'adaptateur réel (modèle « utility » aux variables nommées). Compte UNIQUE de la
// plateforme (variables d'environnement), pas un compte par prestataire. Aucune donnée de festivalier : nom de
// l'événement, étape attendue, nature du message.
import { WHATSAPP_SERVICE, templateText, type WhatsAppCloudClient } from './whatsapp-client';
import type { WhatsAppSettings } from '../config/config';

export const WHATSAPP_NOTIFIER = Symbol('WHATSAPP_NOTIFIER');

/** Libellé de refus de la garde de production (apostrophe typographique, lue par `production-refusals.spec.ts`). */
export const WHATSAPP_NOTIFIER_FAKE_LABEL = 'l’envoi des notifications par WhatsApp';

export type WhatsAppNotificationFailure = 'TIMEOUT' | 'REJECTED' | 'WHATSAPP_ERROR';

export type WhatsAppNotificationResult =
  | { ok: true }
  | { ok: false; code: WhatsAppNotificationFailure };

export interface WhatsAppNotification {
  /** E.164 avec « + » (`app_user.phone`). */
  to: string;
  /** « Rappel » / « Escalade » (ou leur version anglaise). */
  kindLabel: string;
  eventName: string;
  /** Étape attendue, en clair (« la clôture »). */
  stepLabel: string;
}

/** Message au festivalier après la correction d'une recharge (mission RE) : ni solde ni nom. */
export interface WhatsAppCorrection {
  /** E.164 avec « + » (numéro vérifié du compte). */
  to: string;
  eventName: string;
  oldAmount: string;
  /** « corrigée à … » ou « annulée ». */
  outcome: string;
}

export interface WhatsAppNotificationSender {
  readonly isFake?: boolean;
  readonly service?: string;
  /** Faux : jamais configuré à la place du réel ; réel : jeton, numéro d'envoi et nom de modèle posés. */
  isConfigured(): boolean;
  send(message: WhatsAppNotification): Promise<WhatsAppNotificationResult>;
  isCorrectionConfigured(): boolean;
  sendCorrection(message: WhatsAppCorrection): Promise<WhatsAppNotificationResult>;
}

export class FakeWhatsAppNotificationSender implements WhatsAppNotificationSender {
  readonly isFake = true;
  behavior: 'OK' | 'FAIL' | 'UNCONFIGURED' = 'OK';
  readonly received: WhatsAppNotification[] = [];
  readonly corrections: WhatsAppCorrection[] = [];
  /** Code rendu par `sendCorrection` quand `behavior` vaut `FAIL`. */
  failWith: WhatsAppNotificationFailure = 'WHATSAPP_ERROR';

  isConfigured(): boolean {
    return this.behavior !== 'UNCONFIGURED';
  }

  send(message: WhatsAppNotification): Promise<WhatsAppNotificationResult> {
    this.received.push(message);
    return Promise.resolve(
      this.behavior === 'FAIL' ? { ok: false, code: 'WHATSAPP_ERROR' } : { ok: true },
    );
  }

  isCorrectionConfigured(): boolean {
    return this.isConfigured();
  }

  sendCorrection(message: WhatsAppCorrection): Promise<WhatsAppNotificationResult> {
    this.corrections.push(message);
    return Promise.resolve(
      this.behavior === 'FAIL' ? { ok: false, code: this.failWith } : { ok: true },
    );
  }
}

/** Variables nommées du modèle « utility » (à déclarer ainsi chez Meta, voir docs/SERVICES-EXTERNES.md §2.13). */
export const NOTIFY_PARAMETERS = ['kind_label', 'event_name', 'step_label'] as const;

/** Variables nommées du modèle de correction (docs/SERVICES-EXTERNES.md §2.13). */
export const CORRECTION_PARAMETERS = ['event_name', 'old_amount', 'outcome'] as const;

export class RealWhatsAppNotificationSender implements WhatsAppNotificationSender {
  readonly isFake = false;
  readonly service = WHATSAPP_SERVICE;

  constructor(
    private readonly client: WhatsAppCloudClient,
    private readonly settings: WhatsAppSettings,
  ) {}

  isConfigured(): boolean {
    return this.client.canSend() && this.settings.notifyTemplate.name !== null;
  }

  async send(message: WhatsAppNotification): Promise<WhatsAppNotificationResult> {
    if (!this.isConfigured()) return { ok: false, code: 'REJECTED' };
    return this.sendTemplate(message.to, this.settings.notifyTemplate, NOTIFY_PARAMETERS, [
      templateText(message.kindLabel, 30),
      templateText(message.eventName, 60),
      templateText(message.stepLabel, 40),
    ]);
  }

  isCorrectionConfigured(): boolean {
    return this.client.canSend() && this.settings.correctionTemplate.name !== null;
  }

  async sendCorrection(message: WhatsAppCorrection): Promise<WhatsAppNotificationResult> {
    if (!this.isCorrectionConfigured()) return { ok: false, code: 'REJECTED' };
    return this.sendTemplate(message.to, this.settings.correctionTemplate, CORRECTION_PARAMETERS, [
      templateText(message.eventName, 60),
      templateText(message.oldAmount, 30),
      templateText(message.outcome, 60),
    ]);
  }

  private async sendTemplate(
    to: string,
    template: { name: string | null; lang: string },
    names: readonly string[],
    values: string[],
  ): Promise<WhatsAppNotificationResult> {
    const result = await this.client.sendTemplate(to, {
      name: template.name!,
      lang: template.lang,
      components: [
        {
          type: 'body',
          parameters: names.map((name, index) => ({
            type: 'text' as const,
            parameter_name: name,
            text: values[index]!,
          })),
        },
      ],
    });
    if (result.ok) return { ok: true };
    if (result.kind === 'TIMEOUT') return { ok: false, code: 'TIMEOUT' };
    if (result.kind === 'NO_WHATSAPP') return { ok: false, code: 'REJECTED' };
    return { ok: false, code: 'WHATSAPP_ERROR' };
  }
}
