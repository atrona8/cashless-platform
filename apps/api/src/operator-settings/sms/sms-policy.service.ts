// Autorisation des comptes SMS des prestataires (mission AL, WP13 ; ADR-434 ; contrat A7). Une ligne, `PLATFORM_ONLY`
// par défaut, ligne absente comprise. Le retrait désactive les comptes et garde leur contenu : la base le fait dans la
// transaction du changement (0156). Ordre des verrous : le réglage, puis les comptes. Aucun canal de notification du
// prestataire ne sait porter cet avertissement : il n'est pas envoyé (point signalé), l'audit nomme les prestataires.
import { Injectable } from '@nestjs/common';
import { AuditService, type AuditContext } from '../../audit/audit.service';
import type { TxClient } from '../../db/tenant-tx';

export type SmsOperatorChoice = 'PLATFORM_ONLY' | 'OPERATOR_CHOICE';
export const SMS_OPERATOR_CHOICES: readonly SmsOperatorChoice[] = [
  'PLATFORM_ONLY',
  'OPERATOR_CHOICE',
];

@Injectable()
export class SmsPolicyService {
  constructor(private readonly audit: AuditService) {}

  async read(client: TxClient): Promise<{ sms_operator_choice: SmsOperatorChoice }> {
    const { rows } = await client.query<{ sms_operator_choice: SmsOperatorChoice }>(
      'SELECT sms_operator_choice FROM platform_sms_policy',
    );
    return { sms_operator_choice: rows[0]?.sms_operator_choice ?? 'PLATFORM_ONLY' };
  }

  async write(
    client: TxClient,
    choice: SmsOperatorChoice,
    actor: { userId: string; audit: AuditContext },
  ) {
    await client.query('SELECT 1 FROM platform_sms_policy WHERE singleton FOR UPDATE');
    let deactivated: string[] = [];
    if (choice === 'PLATFORM_ONLY') {
      const { rows } = await client.query<{ operator_id: string; active: boolean }>(
        'SELECT operator_id, active FROM operator_sms_account ORDER BY operator_id FOR UPDATE',
      );
      deactivated = rows.filter((row) => row.active).map((row) => row.operator_id);
    }
    await client.query(
      `INSERT INTO platform_sms_policy (singleton, sms_operator_choice, updated_by)
       VALUES (true, $1, $2)
       ON CONFLICT (singleton) DO UPDATE SET sms_operator_choice = EXCLUDED.sms_operator_choice,
         updated_at = clock_timestamp(), updated_by = EXCLUDED.updated_by`,
      [choice, actor.userId],
    );
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: null,
      action: 'PLATFORM_SMS_POLICY_CHANGED',
      objectType: 'platform_sms_policy',
      // Ligne unique du réglage : pas d'identifiant propre, celui de la personne qui change.
      objectId: actor.userId,
      after: { sms_operator_choice: choice, deactivated_operator_ids: deactivated },
    });
    return { sms_operator_choice: choice };
  }
}
