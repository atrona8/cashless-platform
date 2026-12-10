// Place WhatsApp de la chaîne d'envoi du code (mission W ; ADR-66, ADR-229) : adaptateur RÉEL de l'API Cloud de Meta,
// modèle d'authentification. `isFake === false` et `service === 'whatsapp'` : la garde de production le refuse tant que
// `whatsapp` n'est pas dans `PRODUCTION_ENABLED_SERVICES`. Le code et le numéro ne sont jamais journalisés.
import type { OtpProvider, OtpSendResult } from '../customer-auth/otp-providers';
import type { WhatsAppSettings } from '../config/config';
import type { WhatsAppDeliveryBus } from './whatsapp-delivery-bus';
import {
  authenticationTemplate,
  E164,
  WHATSAPP_SERVICE,
  type WhatsAppCloudClient,
} from './whatsapp-client';

/** Meta : le code d'un modèle d'authentification tient en 15 caractères au plus. */
export const WHATSAPP_OTP_MAX_LENGTH = 15;

export class WhatsAppConfigError extends Error {
  constructor(variable: string) {
    super(`${variable} manquant : exigé par l’envoi réel des codes par WhatsApp`);
    this.name = 'WhatsAppConfigError';
  }
}

/** Réglages indispensables à l'envoi du code ; refuse le démarrage (pas de repli silencieux) s'il en manque. */
export function assertOtpConfigured(settings: WhatsAppSettings): void {
  if (settings.accessToken === null) throw new WhatsAppConfigError('WHATSAPP_ACCESS_TOKEN');
  if (settings.phoneNumberId === null) throw new WhatsAppConfigError('WHATSAPP_PHONE_NUMBER_ID');
  if (settings.otpTemplate.name === null)
    throw new WhatsAppConfigError('WHATSAPP_OTP_TEMPLATE_NAME');
}

export class RealWhatsAppOtpProvider implements OtpProvider {
  readonly name = 'whatsapp-cloud-api';
  readonly isFake = false;
  readonly service = WHATSAPP_SERVICE;
  private readonly listeners: Array<(deliveryRef: string) => void> = [];

  constructor(
    private readonly client: WhatsAppCloudClient,
    private readonly settings: WhatsAppSettings,
    bus: WhatsAppDeliveryBus,
  ) {
    assertOtpConfigured(settings);
    bus.onDelivered((messageId) => {
      for (const listener of this.listeners) listener(messageId);
    });
  }

  async send(phone: string, code: string): Promise<OtpSendResult> {
    if (!E164.test(phone) || code.length === 0 || code.length > WHATSAPP_OTP_MAX_LENGTH)
      return { accepted: false };
    const result = await this.client.sendTemplate(
      phone,
      authenticationTemplate(code, this.settings.otpTemplate.name!, this.settings.otpTemplate.lang),
    );
    if (result.ok) return { accepted: true, deliveryRef: result.messageId };
    // Pas de WhatsApp sur ce numéro : la chaîne passe aussitôt au SMS principal.
    if (result.kind === 'NO_WHATSAPP') return { accepted: false, noWhatsApp: true };
    return { accepted: false };
  }

  onDelivery(listener: (deliveryRef: string) => void): void {
    this.listeners.push(listener);
  }
}
