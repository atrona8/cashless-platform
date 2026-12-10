// Noyau WhatsApp (mission W) : client de l'API Cloud, pont des accusés, canal des notifications. Sans accès à la base :
// importé par le module du code festivalier (API publique) ET par le processus `notifier`, qui n'a ni TenantTx ni
// PlatformTx. La route du webhook est dans `WhatsAppWebhookModule` (API publique seulement).
import { Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config';
import { WhatsAppCloudClient } from './whatsapp-client';
import { WhatsAppDeliveryBus, whatsappDeliveryBus } from './whatsapp-delivery-bus';
import {
  FakeWhatsAppNotificationSender,
  RealWhatsAppNotificationSender,
  WHATSAPP_NOTIFIER,
  type WhatsAppNotificationSender,
} from './whatsapp-notification-sender';

export const WHATSAPP_CLIENT = Symbol('WHATSAPP_CLIENT');

/** Mode du service : réglage `WHATSAPP`, sinon `real` en production et `fake` ailleurs. */
export function whatsappMode(
  config: Pick<AppConfig, 'production' | 'externalModes'>,
): 'fake' | 'real' {
  return config.externalModes?.whatsapp ?? (config.production ? 'real' : 'fake');
}

/**
 * Réel (`WHATSAPP=real`) ou faux. Le faux n'est PAS refusé ici : `assertProcessIsSafe` le refuse en production sous son
 * libellé (règle 2), comme les autres faux du processus ; le réel y est refusé par la même garde tant que `whatsapp`
 * n'est pas dans `PRODUCTION_ENABLED_SERVICES`.
 */
export function createWhatsAppNotifier(
  config: Pick<AppConfig, 'production' | 'externalModes' | 'whatsapp'>,
  client: WhatsAppCloudClient,
): WhatsAppNotificationSender {
  return whatsappMode(config) === 'real'
    ? new RealWhatsAppNotificationSender(client, config.whatsapp)
    : new FakeWhatsAppNotificationSender();
}

@Module({
  providers: [
    { provide: WhatsAppDeliveryBus, useValue: whatsappDeliveryBus },
    {
      provide: WHATSAPP_CLIENT,
      inject: [APP_CONFIG],
      useFactory: (config: Pick<AppConfig, 'whatsapp'>) => new WhatsAppCloudClient(config.whatsapp),
    },
    {
      provide: WHATSAPP_NOTIFIER,
      inject: [APP_CONFIG, WHATSAPP_CLIENT],
      useFactory: createWhatsAppNotifier,
    },
  ],
  exports: [WhatsAppDeliveryBus, WHATSAPP_CLIENT, WHATSAPP_NOTIFIER],
})
export class WhatsAppModule {}
