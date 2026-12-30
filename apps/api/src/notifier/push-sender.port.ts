// Port d'envoi de l'alerte sur le téléphone (mission RE, WP06 ; ADR-476). Un envoi ne lève jamais et
// ne journalise rien. `stale` : le fournisseur dit le jeton périmé, il est retiré par la base.
export const PUSH_SENDER = Symbol('PUSH_SENDER');
/** Nom du service externe de l'adaptateur réel (`PRODUCTION_ENABLED_SERVICES`). */
export const PUSH_SERVICE = 'push.fcm';

export interface PushMessage {
  token: string;
  platform: 'ANDROID' | 'IOS';
  title: string;
  body: string;
}

export type PushFailureCode = 'PUSH_ERROR' | 'TIMEOUT' | 'REJECTED' | 'UNKNOWN';
export type PushResult = { ok: true } | { ok: false; code: PushFailureCode; stale: boolean };

export interface PushSender {
  readonly isFake?: boolean;
  readonly service?: string;
  /** Faux : rien ne sera envoyé, l'alerte est écartée. */
  isConfigured(): boolean;
  send(message: PushMessage): Promise<PushResult>;
}

/** Faux, pour les tests et le développement : refusé au démarrage en production (règle 2). */
export class FakePushSender implements PushSender {
  readonly isFake = true;
  readonly sent: PushMessage[] = [];
  failure = false;
  result: PushResult = { ok: true };

  isConfigured(): boolean {
    return true;
  }

  send(message: PushMessage): Promise<PushResult> {
    if (this.failure) return Promise.reject(new Error('panne'));
    this.sent.push(message);
    return Promise.resolve(this.result);
  }
}

/** Sans clés en production : éteint. Rien n'est simulé, aucun envoi n'est dit réussi. */
export class DisabledPushSender implements PushSender {
  isConfigured(): boolean {
    return false;
  }

  send(): Promise<PushResult> {
    return Promise.resolve({ ok: false, code: 'REJECTED', stale: false });
  }
}
