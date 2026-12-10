// Émission du code d'activation d'un caissier (`resendCashierAccess`, mission 14m WP09 ; ORG-12, FR-016, NFR-006,
// ADR-339). La base ne garde que l'empreinte HMAC (`cashier_activation_code_issue`, SECURITY DEFINER, qui annule le
// code ouvert et revérifie l'auteur) ; le code n'existe que dans la réponse de la route `transient`. L'audit ne porte
// ni le code ni l'empreinte. Émission seule : l'activation et le PIN arrivent avec la mission E.
import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import type { TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import type { TenantActor } from '../../organization/tenant/tenant-access';
import { scopesHeld } from '../../organization/tenant/tenant-access';
import { cashierCodeHash, CASHIER_CODE_KEY, generateCashierCode } from './cashier-code';

export interface IssuedCashierCode {
  user_id: string;
  code: string;
  expires_at: string;
}

@Injectable()
export class CashierAccessService {
  constructor(
    private readonly audit: AuditService,
    @Inject(CASHIER_CODE_KEY) private readonly key: Buffer,
  ) {}

  async issue(client: TxClient, actor: TenantActor, userId: string): Promise<IssuedCashierCode> {
    const organizers = scopesHeld(actor.principal, 'ORGANIZER_ADMIN', 'ORGANIZER');
    // Personne ayant un rôle CASHIER sur un événement (ou un organisateur) de ses organisateurs : sinon 404 neutre.
    const found = await client.query<{ status: string }>(
      `SELECT u.status
         FROM app_user u
        WHERE u.id = $1::uuid AND u.operator_id = $2::uuid
          AND EXISTS (
            SELECT 1 FROM role_assignment c
             WHERE c.user_id = u.id AND c.operator_id = u.operator_id
               AND c.role = 'CASHIER' AND c.revoked_at IS NULL
               AND (CASE c.scope_type
                      WHEN 'ORGANIZER' THEN c.scope_id
                      WHEN 'EVENT' THEN (SELECT e.organizer_id FROM event e WHERE e.id = c.scope_id)
                    END) = ANY ($3::uuid[]))`,
      [userId, actor.operatorId, organizers],
    );
    const person = found.rows[0];
    if (!person) throw new ProblemException('NOT_FOUND');
    if (person.status !== 'ACTIVE')
      throw new ProblemException('CONFLICT_STATE', {
        status: 409,
        detail: 'Ce compte est désactivé : aucun code ne peut être émis.',
      });

    const code = generateCashierCode();
    const { rows } = await client.query<{ expires_at: Date }>(
      'SELECT cashier_activation_code_issue($1::uuid, $2, $3::uuid) AS expires_at',
      [userId, cashierCodeHash(userId, code, this.key), actor.principal.userId],
    );
    const expiresAt = rows[0]!.expires_at.toISOString();
    await this.audit.record(client, {
      ...actor.audit,
      operatorId: actor.operatorId,
      action: 'CASHIER_ACCESS_CODE_ISSUED',
      objectType: 'user',
      objectId: userId,
      // Ni le code ni son empreinte.
      after: { expires_at: expiresAt },
    });
    return { user_id: userId, code, expires_at: expiresAt };
  }
}
