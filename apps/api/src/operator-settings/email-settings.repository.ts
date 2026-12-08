// Accès à `operator_email_settings` (migration 0111). La lecture est un SELECT explicite SANS `password_sealed` :
// le mot de passe scellé n'est lu que par l'essai SMTP (WP05), jamais ici.
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../db/tenant-tx';
import type { EmailSettingsInput, EmailSettingsRow } from './email-settings.dto';

const READ_COLUMNS = `from_address, display_name, smtp_host, smtp_port, smtp_username,
       (password_sealed IS NOT NULL) AS password_set, password_set_at,
       last_test_at, last_test_ok, last_test_failure_code, updated_at`;

@Injectable()
export class EmailSettingsRepository {
  async find(client: TxClient, operatorId: string): Promise<EmailSettingsRow | undefined> {
    const { rows } = await client.query<EmailSettingsRow>(
      `SELECT ${READ_COLUMNS} FROM operator_email_settings WHERE operator_id = $1`,
      [operatorId],
    );
    return rows[0];
  }

  /** Verrouille la ligne et rend ses champs visibles (pour nommer les champs changés), sans le scellé. */
  async findForUpdate(client: TxClient, operatorId: string): Promise<EmailSettingsRow | undefined> {
    const { rows } = await client.query<EmailSettingsRow>(
      `SELECT ${READ_COLUMNS} FROM operator_email_settings WHERE operator_id = $1 FOR UPDATE`,
      [operatorId],
    );
    return rows[0];
  }

  /** Crée ou remplace ; `sealed` absent : le mot de passe déjà enregistré reste en place. */
  async upsert(
    client: TxClient,
    operatorId: string,
    input: EmailSettingsInput,
    sealed: string | null,
    updatedBy: string | null,
  ): Promise<EmailSettingsRow> {
    const { rows } = await client.query<EmailSettingsRow>(
      `INSERT INTO operator_email_settings
         (operator_id, from_address, display_name, smtp_host, smtp_port, smtp_username,
          password_sealed, password_set_at, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7::text,
               CASE WHEN $7::text IS NULL THEN NULL ELSE clock_timestamp() END, $8)
       ON CONFLICT (operator_id) DO UPDATE SET
         from_address = EXCLUDED.from_address, display_name = EXCLUDED.display_name,
         smtp_host = EXCLUDED.smtp_host, smtp_port = EXCLUDED.smtp_port,
         smtp_username = EXCLUDED.smtp_username,
         password_sealed = coalesce(EXCLUDED.password_sealed, operator_email_settings.password_sealed),
         password_set_at = CASE WHEN EXCLUDED.password_sealed IS NULL
                                THEN operator_email_settings.password_set_at
                                ELSE EXCLUDED.password_set_at END,
         updated_at = clock_timestamp(), updated_by = EXCLUDED.updated_by
       RETURNING ${READ_COLUMNS}`,
      [
        operatorId,
        input.fromAddress,
        input.displayName,
        input.smtpHost,
        input.smtpPort,
        input.smtpUsername,
        sealed,
        updatedBy,
      ],
    );
    return rows[0]!;
  }
}
