// Port d'envoi des SMS du prestataire (mission 14m, WP06 ; interfaces-lots § 5 ; PLT-09, ADR-336). Fournisseurs en
// liste fermée : l'URL de chaque fournisseur est fixée dans son adaptateur, jamais saisie (aucune surface SSRF).
// Aucun adaptateur réel dans le dépôt : seul le faux existe, refusé au démarrage en production (garde de WP07, libellé
// « l’envoi des SMS du prestataire »). Le secret voyage en `Buffer` que l'appelant met à zéro ; le texte d'erreur d'un
// fournisseur n'est jamais rendu : seul un code de la liste fermée.
export const SMS_SENDER = Symbol('SMS_SENDER');

export type SmsProvider = 'FAKE_A' | 'FAKE_B';
export const SMS_PROVIDERS: readonly SmsProvider[] = ['FAKE_A', 'FAKE_B'];

export type SmsFailureCode =
  | 'AUTH_FAILED'
  | 'CONNECTION_FAILED'
  | 'TIMEOUT'
  | 'SENDER_REFUSED'
  | 'RECIPIENT_REFUSED';

export type SmsResult = { ok: true } | { ok: false; code: SmsFailureCode };

export interface SmsSendInput {
  provider: SmsProvider;
  senderId: string;
  secret: Buffer;
  to: string;
  text: string;
}

export interface SmsSender {
  readonly isFake: boolean;
  readonly service: 'sms.operator';
  send(input: SmsSendInput): Promise<SmsResult>;
}

/**
 * Compte SMS de la plateforme (mission AL, WP13 ; ADR-288, ADR-434) : employé quand le prestataire n'a pas de compte
 * utilisable. Aucun secret ni réglage ici ; aucun adaptateur réel dans le dépôt : seul le faux, refusé en production.
 */
export const PLATFORM_SMS_SENDER = Symbol('PLATFORM_SMS_SENDER');

export interface PlatformSmsSender {
  readonly isFake: boolean;
  readonly service: 'sms.platform';
  send(input: { to: string; text: string }): Promise<SmsResult>;
}
