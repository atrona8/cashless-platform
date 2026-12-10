// Envoi réel par SMTP (nodemailer) pour l'e-mail d'essai (WP05 ; interfaces.md §5, research R5 et R6). Points de
// sécurité : connexion à l'ADRESSE déjà contrôlée (`ip`), nom gardé pour SNI et vérification du certificat ; TLS
// exigé (implicite sur 465, STARTTLS exigé sinon, aucune reprise en clair) ; délais de 10 s ; aucun journal de
// nodemailer ; le texte d'erreur du serveur n'est ni rendu ni journalisé (seul un code) ; mot de passe mis à zéro.
// À faire relire par une personne.
import { createTransport } from 'nodemailer';
import type {
  FailureCode,
  MailMessageInput,
  MailResult,
  MailSender,
  TestMailInput,
  TestMailOutcome,
} from './mail-sender.port';

export const SMTP_TIMEOUT_MS = 10_000;

/** Correspondance des codes nodemailer ; tout ce qui n'est pas listé vaut `CONNECTION_FAILED`. */
export function failureCodeOf(error: unknown): FailureCode {
  const code = (error as { code?: unknown } | null)?.code;
  switch (code) {
    case 'EAUTH':
      return 'AUTH_FAILED';
    case 'ETIMEDOUT':
      return 'TIMEOUT';
    case 'ETLS':
    case 'EREQUIRETLS':
      return 'TLS_REQUIRED';
    case 'EENVELOPE':
      return 'ADDRESS_REFUSED';
    default:
      return 'CONNECTION_FAILED';
  }
}

/** Fabrique du transport : remplaçable par les tests unitaires (transport simulé). */
export type TransportFactory = typeof createTransport;

/** En-tête « nom d'affichage » : jamais de retour à la ligne ni de guillemet (injection d'en-tête). */
const safeDisplayName = (name: string): string => name.replace(/[\r\n"\\]/g, ' ').trim();

/** Sujet : aucun retour à la ligne (injection d'en-tête), espaces repliés. */
export const safeSubject = (subject: string): string =>
  subject.replace(/[\r\n\u2028\u2029]+/g, ' ').trim();

export class SmtpMailSender implements MailSender {
  readonly isFake = false;
  readonly service = 'mail.smtp' as const;

  constructor(private readonly factory: TransportFactory = createTransport) {}

  send(input: TestMailInput): Promise<TestMailOutcome> {
    return this.deliver(
      input,
      'Cashless : e-mail d’essai / test e-mail',
      'Cet e-mail confirme que le compte d’envoi du prestataire fonctionne.\n\n' +
        'This e-mail confirms that the operator sending account works.',
    );
  }

  /** Message libre (notifications, COM-08) : même transport TLS, mêmes délais, même garde (adresse déjà contrôlée). */
  sendMessage(input: MailMessageInput): Promise<MailResult> {
    return this.deliver(input, safeSubject(input.subject), input.text);
  }

  private async deliver(
    input: TestMailInput,
    subject: string,
    text: string,
  ): Promise<TestMailOutcome> {
    const transporter = this.factory({
      host: input.ip,
      port: input.port,
      secure: input.port === 465,
      requireTLS: input.port !== 465,
      tls: { servername: input.host, rejectUnauthorized: true },
      auth: { user: input.username, pass: input.password.toString('utf8') },
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
      logger: false,
      debug: false,
    });
    try {
      await transporter.sendMail({
        from: { name: safeDisplayName(input.displayName), address: input.from },
        to: input.to,
        subject,
        text,
      });
      return { ok: true };
    } catch (error) {
      // Le message de l'erreur (réponse du serveur) n'est ni rendu ni journalisé.
      return { ok: false, code: failureCodeOf(error) };
    } finally {
      transporter.close();
      input.password.fill(0);
    }
  }
}
