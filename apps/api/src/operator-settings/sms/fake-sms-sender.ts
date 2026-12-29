// Faux envoi de SMS (WP06) : enregistre les envois SANS le secret, résultat programmable. `isFake = true` : refusé au
// démarrage en production (garde de WP07). Jamais de réseau.
import type {
  PlatformSmsSender,
  SmsFailureCode,
  SmsResult,
  SmsSender,
  SmsSendInput,
} from './sms-sender.port';

export type SentSms = Omit<SmsSendInput, 'secret'>;

export class FakeSmsSender implements SmsSender {
  readonly isFake = true;
  readonly service = 'sms.operator' as const;
  /** Code rendu aux envois suivants ; `null` : réussite. */
  failWith: SmsFailureCode | null = null;
  readonly sent: SentSms[] = [];

  send(input: SmsSendInput): Promise<SmsResult> {
    const { secret: _secret, ...kept } = input;
    this.sent.push(kept);
    return Promise.resolve(this.failWith ? { ok: false, code: this.failWith } : { ok: true });
  }
}

/** Faux compte de la plateforme : mêmes règles (aucun réseau, refusé en production). */
export class FakePlatformSmsSender implements PlatformSmsSender {
  readonly isFake = true;
  readonly service = 'sms.platform' as const;
  failWith: SmsFailureCode | null = null;
  readonly sent: Array<{ to: string; text: string }> = [];

  send(input: { to: string; text: string }): Promise<SmsResult> {
    this.sent.push({ ...input });
    return Promise.resolve(this.failWith ? { ok: false, code: this.failWith } : { ok: true });
  }
}
