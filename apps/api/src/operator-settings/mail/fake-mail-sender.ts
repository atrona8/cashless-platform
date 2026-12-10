// Faux envoi d'e-mails (WP05) : enregistre les envois SANS le mot de passe, résultat programmable. Refusé en
// production (`isFake = true`, garde de `bootstrap.ts`). Jamais de réseau.
import type {
  FailureCode,
  MailMessageInput,
  MailResult,
  MailSender,
  TestMailInput,
  TestMailOutcome,
} from './mail-sender.port';

export type SentRecord = Omit<TestMailInput, 'password'>;
export type SentMessage = Omit<MailMessageInput, 'password'>;

export class FakeMailSender implements MailSender {
  readonly isFake = true;
  readonly service = 'mail.smtp' as const;
  /** Résultat rendu au prochain envoi (et aux suivants) : `null` = réussite. */
  failWith: FailureCode | null = null;
  readonly sent: SentRecord[] = [];
  /** Messages libres enregistrés (sans mot de passe). */
  readonly messages: SentMessage[] = [];

  send(input: TestMailInput): Promise<TestMailOutcome> {
    // Le mot de passe est écarté ici : le faux n'en garde aucune trace.
    const { password: _password, ...kept } = input;
    this.sent.push(kept);
    return Promise.resolve(this.failWith ? { ok: false, code: this.failWith } : { ok: true });
  }

  sendMessage(input: MailMessageInput): Promise<MailResult> {
    const { password: _password, ...kept } = input;
    this.messages.push(kept);
    return Promise.resolve(this.failWith ? { ok: false, code: this.failWith } : { ok: true });
  }
}
