// Envoi d'un SMS par le compte du prestataire, sinon par celui de la plateforme (ADR-288, ADR-434),
// commun aux notifications du personnel et aux messages aux festivaliers (mission RE, WP06). Aucun
// numéro, secret ni texte dans un journal : seul un code fermé est rendu.
// A FAIRE RELIRE PAR UNE PERSONNE (ouverture du secret scellé hors de l'API).
import {
  SMS_PROVIDERS,
  type PlatformSmsSender,
  type SmsFailureCode,
  type SmsProvider,
  type SmsSender,
} from '../operator-settings/sms/sms-sender.port';
import type { SmsVault } from '../operator-settings/sms/sms-vault';
import type { SmsAccountJson } from './deliveries.repository';

export interface SmsPorts {
  vault: SmsVault;
  sms: SmsSender;
  platformSms: PlatformSmsSender;
}

export type SmsDeliveryCode =
  | 'SMS_ERROR'
  | 'TIMEOUT'
  | 'REJECTED'
  | 'NOT_CONFIGURED'
  | 'SECRET_UNAVAILABLE';

export type SmsOutcome = { status: 'SENT' } | { status: 'FAILED'; code: SmsDeliveryCode };

const SMS_CODES: Record<SmsFailureCode, SmsDeliveryCode> = {
  AUTH_FAILED: 'SMS_ERROR',
  CONNECTION_FAILED: 'SMS_ERROR',
  TIMEOUT: 'TIMEOUT',
  SENDER_REFUSED: 'REJECTED',
  RECIPIENT_REFUSED: 'REJECTED',
};

export async function deliverSms(
  ports: SmsPorts,
  input: { operatorId: string; account: SmsAccountJson | null; to: string; text: string },
): Promise<SmsOutcome> {
  const { account, to, text } = input;
  // Aucun compte du prestataire utilisable : compte de la plateforme. Un compte du prestataire en
  // panne ne bascule jamais ici : il est rendu par la base et tenu pour le sien.
  if (account === null) {
    const sent = await ports.platformSms.send({ to, text });
    return sent.ok ? { status: 'SENT' } : { status: 'FAILED', code: SMS_CODES[sent.code] };
  }
  if (!(SMS_PROVIDERS as readonly string[]).includes(account.provider))
    return { status: 'FAILED', code: 'NOT_CONFIGURED' };
  let secret: Buffer;
  try {
    secret = ports.vault.openSmsSecret(input.operatorId, account.secret_sealed);
  } catch {
    return { status: 'FAILED', code: 'SECRET_UNAVAILABLE' };
  }
  try {
    const result = await ports.sms.send({
      provider: account.provider as SmsProvider,
      senderId: account.sender_id,
      secret,
      to,
      text,
    });
    return result.ok ? { status: 'SENT' } : { status: 'FAILED', code: SMS_CODES[result.code] };
  } finally {
    secret.fill(0);
  }
}
