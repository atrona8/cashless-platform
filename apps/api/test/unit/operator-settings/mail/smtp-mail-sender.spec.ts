// Adaptateur réel de l'essai SMTP (WP05 ; A1 à A6 de research R6), transport nodemailer SIMULÉ : aucun réseau.
import {
  failureCodeOf,
  SMTP_TIMEOUT_MS,
  SmtpMailSender,
  type TransportFactory,
} from '../../../../src/operator-settings/mail/smtp-mail-sender';
import type { TestMailInput } from '../../../../src/operator-settings/mail/mail-sender.port';

interface Transport {
  sendMail: jest.Mock;
  close: jest.Mock;
}

function setup(sendMail: jest.Mock = jest.fn().mockResolvedValue({})) {
  const transport: Transport = { sendMail, close: jest.fn() };
  const factory = jest.fn(() => transport) as unknown as jest.MockedFunction<TransportFactory>;
  return { transport, factory, sender: new SmtpMailSender(factory) };
}

const input = (over: Partial<TestMailInput> = {}): TestMailInput => ({
  host: 'smtp.exemple.sn',
  ip: '93.184.216.34',
  port: 587,
  username: 'utilisateur',
  password: Buffer.from('Mot-de-passe-Secret-77'),
  from: 'envoi@exemple.sn',
  displayName: 'Festival',
  to: 'admin@exemple.sn',
  ...over,
});

describe('options passées à nodemailer', () => {
  it('587 : connexion à l’IP, SNI = nom, STARTTLS exigé, certificat vérifié, délais, aucun journal', async () => {
    const { factory, sender } = setup();
    await sender.send(input());
    expect(factory).toHaveBeenCalledWith({
      host: '93.184.216.34',
      port: 587,
      secure: false,
      requireTLS: true,
      tls: { servername: 'smtp.exemple.sn', rejectUnauthorized: true },
      auth: { user: 'utilisateur', pass: 'Mot-de-passe-Secret-77' },
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
      logger: false,
      debug: false,
    });
    expect(SMTP_TIMEOUT_MS).toBe(10_000);
  });

  it('465 : TLS implicite ; 25 et 2525 : STARTTLS exigé', async () => {
    for (const [port, secure, requireTLS] of [
      [465, true, false],
      [25, false, true],
      [2525, false, true],
    ] as const) {
      const { factory, sender } = setup();
      await sender.send(input({ port }));
      expect(factory.mock.calls[0]![0]).toMatchObject({ port, secure, requireTLS });
    }
  });

  it('le message ne contient que le texte fixe, le destinataire donné et un nom d’affichage assaini', async () => {
    const { transport, sender } = setup();
    await sender.send(input({ displayName: 'Evil"\r\nBcc: x@y.z' }));
    const mail = transport.sendMail.mock.calls[0]![0] as {
      from: { name: string; address: string };
      to: string;
    };
    expect(mail.to).toBe('admin@exemple.sn');
    expect(mail.from.address).toBe('envoi@exemple.sn');
    expect(mail.from.name).not.toMatch(/[\r\n"]/);
  });
});

describe('résultat, nettoyage', () => {
  it('succès : ok, transport fermé, mot de passe mis à zéro', async () => {
    const { transport, sender } = setup();
    const password = Buffer.from('Mot-de-passe-Secret-77');
    await expect(sender.send(input({ password }))).resolves.toEqual({ ok: true });
    expect(transport.close).toHaveBeenCalledTimes(1);
    expect(password.every((b) => b === 0)).toBe(true);
  });

  it.each([
    ['EAUTH', 'AUTH_FAILED'],
    ['ETIMEDOUT', 'TIMEOUT'],
    ['ESOCKET', 'CONNECTION_FAILED'],
    ['ECONNECTION', 'CONNECTION_FAILED'],
    ['ETLS', 'TLS_REQUIRED'],
    ['EREQUIRETLS', 'TLS_REQUIRED'],
    ['EENVELOPE', 'ADDRESS_REFUSED'],
    ['AUTRE', 'CONNECTION_FAILED'],
    [undefined, 'CONNECTION_FAILED'],
  ])('erreur %s : code %s, transport fermé, mot de passe mis à zéro', async (code, expected) => {
    const failure = Object.assign(new Error('535 5.7.8 Mot-de-passe-Secret-77 refusé'), { code });
    const { transport, sender } = setup(jest.fn().mockRejectedValue(failure));
    const password = Buffer.from('Mot-de-passe-Secret-77');
    const outcome = await sender.send(input({ password }));
    expect(outcome).toEqual({ ok: false, code: expected });
    // Le texte d'erreur du serveur n'est jamais rendu.
    expect(JSON.stringify(outcome)).not.toMatch(/535|refusé|Secret/);
    expect(transport.close).toHaveBeenCalledTimes(1);
    expect(password.every((b) => b === 0)).toBe(true);
  });

  it('aucune écriture sur la console ni sur la sortie : le texte du serveur n’est pas journalisé', async () => {
    const captured: string[] = [];
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation((...a: unknown[]) => void captured.push(String(a))),
    );
    const failure = Object.assign(new Error('535 texte-du-serveur'), { code: 'EAUTH' });
    const { sender } = setup(jest.fn().mockRejectedValue(failure));
    try {
      await sender.send(input());
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
    expect(captured.join('\n')).not.toMatch(/texte-du-serveur|Secret/);
  });

  it('failureCodeOf : une valeur qui n’est pas une erreur vaut CONNECTION_FAILED', () => {
    expect(failureCodeOf(null)).toBe('CONNECTION_FAILED');
    expect(failureCodeOf('EAUTH')).toBe('CONNECTION_FAILED');
  });

  it('adaptateur réel : isFake faux, service mail.smtp', () => {
    const sender = new SmtpMailSender();
    expect(sender.isFake).toBe(false);
    expect(sender.service).toBe('mail.smtp');
  });
});
