// Essai d'envoi du compte SMTP du prestataire (WP05 ; interfaces.md §5). Ordre : réglages (409), mot de passe (409),
// destinataire (409), limite (429), garde anti-SSRF (422), envoi. Le destinataire est TOUJOURS l'e-mail de la
// personne connectée (aucune donnée de la requête). Un échec d'envoi est un 200 avec `ok: false` et un code ; le
// texte d'erreur du serveur n'est ni rendu, ni journalisé, ni audité. Le mot de passe est ouvert pour l'envoi
// seulement, mis à zéro ensuite, jamais écrit nulle part. À faire relire par une personne.
import { Inject, Injectable } from '@nestjs/common';
import { AuditService, type AuditContext } from '../../audit/audit.service';
import type { TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import { SmtpVault } from '../smtp-vault';
import {
  MAIL_SENDER,
  type FailureCode,
  type MailSender,
  type TestMailOutcome,
} from './mail-sender.port';
import {
  resolveAllowedSmtpAddress,
  SMTP_HOST_RESOLVER,
  SmtpHostUnresolvableError,
  type HostResolver,
} from './smtp-host-guard';
import { TestEmailLimiter } from './test-email.limiter';
import { TestEmailRepository } from './test-email.repository';

/** `a•••@exemple.sn` : première lettre, trois points, domaine. */
export function maskRecipient(address: string): string {
  const at = address.lastIndexOf('@');
  const first = [...address.slice(0, Math.max(at, 0))][0] ?? '';
  return `${first}•••${at >= 0 ? address.slice(at) : ''}`;
}

@Injectable()
export class TestEmailService {
  constructor(
    private readonly repository: TestEmailRepository,
    private readonly vault: SmtpVault,
    private readonly limiter: TestEmailLimiter,
    private readonly audit: AuditService,
    @Inject(MAIL_SENDER) private readonly sender: MailSender,
    @Inject(SMTP_HOST_RESOLVER) private readonly resolver: HostResolver,
  ) {}

  async send(client: TxClient, operatorId: string, actor: { userId: string; audit: AuditContext }) {
    const settings = await this.repository.findForTest(client, operatorId);
    if (!settings) throw new ProblemException('EMAIL_SETTINGS_NOT_SET', { status: 409 });
    if (settings.password_sealed === null)
      throw new ProblemException('SMTP_PASSWORD_MISSING', { status: 409 });
    const recipient = await this.repository.recipientOf(client, operatorId, actor.userId);
    if (!recipient) throw new ProblemException('RECIPIENT_MISSING', { status: 409 });
    const retryAfter = this.limiter.take(operatorId);
    if (retryAfter !== null)
      throw new ProblemException('RATE_LIMITED', {
        status: 429,
        headers: { 'Retry-After': String(retryAfter) },
      });

    let outcome: TestMailOutcome;
    // La garde passe AVANT l'ouverture du mot de passe : un hôte refusé n'ouvre rien et n'envoie rien.
    let ip: string | null = null;
    try {
      ip = await resolveAllowedSmtpAddress(settings.smtp_host, this.resolver);
    } catch (error) {
      if (!(error instanceof SmtpHostUnresolvableError)) throw error;
    }
    if (ip === null) outcome = { ok: false, code: 'CONNECTION_FAILED' };
    else {
      const password = this.vault.openSmtpPassword(operatorId, settings.password_sealed);
      try {
        outcome = await this.sender.send({
          host: settings.smtp_host,
          ip,
          port: settings.smtp_port,
          username: settings.smtp_username,
          password,
          from: settings.from_address,
          displayName: settings.display_name,
          to: recipient,
        });
      } catch {
        outcome = { ok: false, code: 'CONNECTION_FAILED' };
      } finally {
        password.fill(0);
      }
    }

    const failureCode: FailureCode | null = outcome.ok ? null : outcome.code;
    const testedAt = await this.repository.recordTest(client, operatorId, outcome.ok, failureCode);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId,
      action: 'OPERATOR_TEST_EMAIL_SENT',
      objectType: 'operator_email_settings',
      objectId: operatorId,
      after: { ok: outcome.ok, failure_code: failureCode },
    });
    return {
      ok: outcome.ok,
      failure_code: failureCode,
      tested_at: testedAt.toISOString(),
      recipient_masked: maskRecipient(recipient),
    };
  }
}
