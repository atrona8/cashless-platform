// Compte d'envoi des e-mails du prestataire (WP04). Le mot de passe est scellé avant tout stockage ; il n'est ni
// rendu, ni écrit dans l'audit (`password: 'changed'` au plus), ni journalisé.
import { Injectable } from '@nestjs/common';
import { AuditService, type AuditContext } from '../audit/audit.service';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import {
  emailSettingsDto,
  type EmailSettingsInput,
  type EmailSettingsRow,
} from './email-settings.dto';
import { EmailSettingsRepository } from './email-settings.repository';
import { SmtpVault } from './smtp-vault';

const COMPARED: ReadonlyArray<[keyof EmailSettingsInput, keyof EmailSettingsRow, string]> = [
  ['fromAddress', 'from_address', 'from_address'],
  ['displayName', 'display_name', 'display_name'],
  ['smtpHost', 'smtp_host', 'smtp_host'],
  ['smtpPort', 'smtp_port', 'smtp_port'],
  ['smtpUsername', 'smtp_username', 'smtp_username'],
];

@Injectable()
export class EmailSettingsService {
  constructor(
    private readonly repository: EmailSettingsRepository,
    private readonly vault: SmtpVault,
    private readonly audit: AuditService,
  ) {}

  async read(client: TxClient, operatorId: string) {
    const row = await this.repository.find(client, operatorId);
    if (!row) throw new ProblemException('EMAIL_SETTINGS_NOT_SET', { status: 404 });
    return emailSettingsDto(row);
  }

  async write(
    client: TxClient,
    operatorId: string,
    input: EmailSettingsInput,
    actor: { userId: string | null; audit: AuditContext },
  ) {
    const before = await this.repository.findForUpdate(client, operatorId);
    const sealed =
      input.password === undefined ? null : this.vault.sealSmtpPassword(operatorId, input.password);
    const row = await this.repository.upsert(client, operatorId, input, sealed, actor.userId);
    // Champs changés, nommés ; le mot de passe : « changed » seulement, jamais sa valeur.
    const changed: Record<string, string | number> = {};
    for (const [inKey, rowKey, name] of COMPARED)
      if (!before || before[rowKey] !== input[inKey])
        changed[name] = input[inKey] as string | number;
    if (input.password !== undefined) changed.password = 'changed';
    await this.audit.record(client, {
      ...actor.audit,
      operatorId,
      action: 'OPERATOR_EMAIL_SETTINGS_UPDATED',
      objectType: 'operator_email_settings',
      objectId: operatorId,
      after: { created: !before, changed },
    });
    return emailSettingsDto(row);
  }
}
