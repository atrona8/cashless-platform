// Port d'envoi des e-mails du prestataire (mission 14f, WP05 ; interfaces.md §5). Deux adaptateurs : `smtp-mail-sender`
// (réel, nodemailer) et `fake-mail-sender` (faux réglable, refusé en production). Le mot de passe voyage en `Buffer`
// que l'appelant met à zéro. Le texte d'erreur d'un serveur n'est jamais rendu : seul un code de la liste ci-dessous.
export const MAIL_SENDER = Symbol('MAIL_SENDER');

export type FailureCode =
  | 'AUTH_FAILED'
  | 'CONNECTION_FAILED'
  | 'TLS_REQUIRED'
  | 'TIMEOUT'
  | 'ADDRESS_REFUSED';

export type SmtpPort = 25 | 465 | 587 | 2525;

export interface TestMailInput {
  /** Nom du serveur : sert seulement au SNI et à la vérification du certificat. */
  host: string;
  /** Adresse déjà contrôlée par la garde anti-SSRF : c'est elle qui est jointe, jamais le nom. */
  ip: string;
  port: SmtpPort;
  username: string;
  password: Buffer;
  from: string;
  displayName: string;
  to: string;
}

export type TestMailOutcome = { ok: true } | { ok: false; code: FailureCode };

/** Résultat d'un envoi : même forme que l'essai (seul un code, jamais le texte du serveur). */
export type MailResult = TestMailOutcome;

/** Message libre (mission 14m, WP07 ; COM-08) : les champs du mail d'essai, plus le sujet et le texte. */
export interface MailMessageInput extends TestMailInput {
  subject: string;
  text: string;
}

export interface MailSender {
  readonly isFake: boolean;
  readonly service: 'mail.smtp';
  send(input: TestMailInput): Promise<TestMailOutcome>;
  /** Envoie un message du prestataire (notifications) : même transport, mêmes délais, mot de passe mis à zéro. */
  sendMessage(input: MailMessageInput): Promise<MailResult>;
}
