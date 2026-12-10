// `sendMessage` (mission 14m, WP07 ; T033) : même transport TLS et mêmes délais que l'essai, CR/LF retirés du sujet,
// mot de passe mis à zéro, aucun texte de serveur ; le faux n'enregistre pas le mot de passe ; l'essai est inchangé.
import { FakeMailSender } from '../../../src/operator-settings/mail/fake-mail-sender';
import type { MailMessageInput } from '../../../src/operator-settings/mail/mail-sender.port';
import {
  SMTP_TIMEOUT_MS,
  SmtpMailSender,
  type TransportFactory,
} from '../../../src/operator-settings/mail/smtp-mail-sender';

const input = (over: Partial<MailMessageInput> = {}): MailMessageInput => ({
  host: 'smtp.exemple.sn',
  ip: '93.184.216.34',
  port: 587,
  username: 'utilisateur',
  password: Buffer.from('Mot-de-passe-Secret-77'),
  from: 'envoi@exemple.sn',
  displayName: 'Festival',
  to: 'admin@exemple.sn',
  subject: 'Sujet\r\nBcc: x@y.z',
  text: 'Corps',
  ...over,
});

function setup(sendMail: jest.Mock = jest.fn().mockResolvedValue({})) {
  const transport = { sendMail, close: jest.fn() };
  const factory = jest.fn(() => transport) as unknown as jest.MockedFunction<TransportFactory>;
  return { transport, factory, sender: new SmtpMailSender(factory) };
}

describe('sendMessage', () => {
  it('mêmes options de transport que l’essai ; sujet sans CR/LF ; texte donné ; mot de passe à zéro', async () => {
    const { transport, factory, sender } = setup();
    const i = input();
    expect(await sender.sendMessage(i)).toEqual({ ok: true });
    expect(factory.mock.calls[0]![0]).toMatchObject({
      host: '93.184.216.34',
      port: 587,
      secure: false,
      requireTLS: true,
      tls: { servername: 'smtp.exemple.sn', rejectUnauthorized: true },
      connectionTimeout: SMTP_TIMEOUT_MS,
      logger: false,
      debug: false,
    });
    const mail = transport.sendMail.mock.calls[0]![0] as { subject: string; text: string };
    expect(mail.subject).toBe('Sujet Bcc: x@y.z');
    expect(mail.text).toBe('Corps');
    expect([...i.password].every((b) => b === 0)).toBe(true);
    expect(transport.close).toHaveBeenCalled();
  });

  it('échec : un code seulement, jamais le texte du serveur ; mot de passe à zéro', async () => {
    const { sender } = setup(
      jest.fn().mockRejectedValue(Object.assign(new Error('TEXTE-SERVEUR'), { code: 'EAUTH' })),
    );
    const i = input();
    const result = await sender.sendMessage(i);
    expect(result).toEqual({ ok: false, code: 'AUTH_FAILED' });
    expect(JSON.stringify(result)).not.toContain('TEXTE-SERVEUR');
    expect([...i.password].every((b) => b === 0)).toBe(true);
  });

  it('l’essai garde son sujet et son texte fixes', async () => {
    const { transport, sender } = setup();
    await sender.send(input());
    const mail = transport.sendMail.mock.calls[0]![0] as { subject: string };
    expect(mail.subject).toContain('e-mail d’essai');
  });

  it('le faux enregistre le message sans le mot de passe et suit failWith', async () => {
    const fake = new FakeMailSender();
    await fake.sendMessage(input());
    expect(fake.messages).toHaveLength(1);
    expect(JSON.stringify(fake.messages)).not.toContain('password');
    fake.failWith = 'TIMEOUT';
    expect(await fake.sendMessage(input())).toEqual({ ok: false, code: 'TIMEOUT' });
  });
});
