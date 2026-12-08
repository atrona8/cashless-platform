// Accès de l'essai SMTP à `operator_email_settings` et au destinataire. Seul ce fichier lit `password_sealed`
// (jamais rendu, jamais journalisé) ; la lecture est cloisonnée par RLS et par `operator_id` explicite.
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../../db/tenant-tx';

export interface TestSettingsRow {
  from_address: string;
  display_name: string;
  smtp_host: string;
  smtp_port: 25 | 465 | 587 | 2525;
  smtp_username: string;
  password_sealed: string | null;
}

@Injectable()
export class TestEmailRepository {
  async findForTest(client: TxClient, operatorId: string): Promise<TestSettingsRow | undefined> {
    const { rows } = await client.query<TestSettingsRow>(
      `SELECT from_address, display_name, smtp_host, smtp_port, smtp_username, password_sealed
         FROM operator_email_settings WHERE operator_id = $1`,
      [operatorId],
    );
    return rows[0];
  }

  /** Adresse e-mail de la personne connectée (destinataire de l'essai) ; `null` si elle n'en a pas. */
  async recipientOf(client: TxClient, operatorId: string, userId: string): Promise<string | null> {
    const { rows } = await client.query<{ email: string | null }>(
      `SELECT email FROM app_user WHERE id = $1 AND operator_id = $2`,
      [userId, operatorId],
    );
    return rows[0]?.email ?? null;
  }

  /** Enregistre le dernier essai ; rend l'instant posé par la base. */
  async recordTest(
    client: TxClient,
    operatorId: string,
    ok: boolean,
    failureCode: string | null,
  ): Promise<Date> {
    const { rows } = await client.query<{ last_test_at: Date }>(
      `UPDATE operator_email_settings
          SET last_test_at = clock_timestamp(), last_test_ok = $2, last_test_failure_code = $3
        WHERE operator_id = $1
        RETURNING last_test_at`,
      [operatorId, ok, failureCode],
    );
    return rows[0]!.last_test_at;
  }
}
