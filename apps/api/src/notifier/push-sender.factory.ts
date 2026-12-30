// Choix de l'envoi des alertes (mission RE, WP06) : faux hors production ; en production,
// l'adaptateur réel si les clés Firebase sont posées (refusé tant qu'il n'est pas essayé), sinon
// éteint.
import type { AppConfig } from '../config/config';
import { FcmPushSender } from './fcm-push-sender';
import { DisabledPushSender, FakePushSender, type PushSender } from './push-sender.port';

export function createPushSender(config: Pick<AppConfig, 'production' | 'fcm'>): PushSender {
  if (!config.production) return new FakePushSender();
  return config.fcm ? new FcmPushSender(config.fcm) : new DisabledPushSender();
}
