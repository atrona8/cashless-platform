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

export interface WhatsAppNotificationSender {
  readonly isFake?: boolean;
  readonly service?: string;
  /** Faux : jamais configuré à la place du réel ; réel : jeton, numéro d'envoi et nom de modèle posés. */
  isConfigured(): boolean;
  send(message: WhatsAppNotification): Promise<WhatsAppNotificationResult>;
}

export class FakeWhatsAppNotificationSender implements WhatsAppNotificationSender {
  readonly isFake = true;
  behavior: 'OK' | 'FAIL' | 'UNCONFIGURED' = 'OK';
  readonly received: WhatsAppNotification[] = [];

  isConfigured(): boolean {
    return this.behavior !== 'UNCONFIGURED';
  }

  send(message: WhatsAppNotification): Promise<WhatsAppNotificationResult> {
    this.received.push(message);
    return Promise.resolve(
      this.behavior === 'FAIL' ? { ok: false, code: 'WHATSAPP_ERROR' } : { ok: true },
    );
  }
}

/** Variables nommées du modèle « utility » (à déclarer ainsi chez Meta, voir docs/SERVICES-EXTERNES.md §2.13). */
export const NOTIFY_PARAMETERS = ['kind_label', 'event_name', 'step_label'] as const;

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
    const values: Record<(typeof NOTIFY_PARAMETERS)[number], string> = {
      kind_label: templateText(message.kindLabel, 30),
      event_name: templateText(message.eventName, 60),
      step_label: templateText(message.stepLabel, 40),
    };
    const result = await this.client.sendTemplate(message.to, {
      name: this.settings.notifyTemplate.name!,
      lang: this.settings.notifyTemplate.lang,
      components: [
        {
          type: 'body',
          parameters: NOTIFY_PARAMETERS.map((name) => ({
            type: 'text' as const,
            parameter_name: name,
            text: values[name],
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
