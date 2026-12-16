// Émission du code d'activation d'un caissier (`resendCashierAccess`, mission 14m WP09 ; ORG-12,
// FR-016, NFR-006,
// ADR-339). La base ne garde que l'empreinte HMAC (`cashier_activation_code_issue`, SECURITY
// DEFINER, qui annule le
// code ouvert et revérifie l'auteur) ; le code n'existe que dans la réponse de la route
// `transient`. L'audit ne porte
// ni le code ni l'empreinte. Mission E (WP07) : vaut pour un caissier ou un superviseur (E9) ;
// crée le compte miroir
// au premier code ; retire le PIN (royaume des terminaux), ferme les sessions ; `IN_PERSON` seul
// (ADR-366 :
// `SMS` ou `EMAIL` → 409 avant toute émission ou retrait de PIN).
import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import type { TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import type { TenantActor } from '../../organization/tenant/tenant-access';
import { scopesHeld } from '../../organization/tenant/tenant-access';
import { CascadeService } from '../../configuration/cascade.service';
import {
  TERMINAL_IDENTITY,
  TerminalIdentityError,
  type TerminalIdentity,
} from '../staff-accounts/terminal-identity';
import { cashierCodeHash, CASHIER_CODE_KEY, generateCashierCode } from './cashier-code';
import { StaffMirror } from './staff-mirror';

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
    private readonly cascade: CascadeService,
    private readonly mirror: StaffMirror,
    @Inject(TERMINAL_IDENTITY) private readonly identity: TerminalIdentity,
  ) {}

  async issue(client: TxClient, actor: TenantActor, userId: string): Promise<IssuedCashierCode> {
    const organizers = scopesHeld(actor.principal, 'ORGANIZER_ADMIN', 'ORGANIZER');
    // Personne ayant un rôle CASHIER ou SUPERVISOR (E9) sur un événement (ou un organisateur) de
    // ses organisateurs : sinon 404 neutre.
    const found = await client.query<{ status: string }>(
      `SELECT u.status
         FROM app_user u
        WHERE u.id = $1::uuid AND u.operator_id = $2::uuid
          AND EXISTS (
            SELECT 1 FROM role_assignment c
             WHERE c.user_id = u.id AND c.operator_id = u.operator_id
               AND c.role IN ('CASHIER', 'SUPERVISOR') AND c.revoked_at IS NULL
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

    await this.assertInPerson(client, userId, organizers);

    // Retrait du PIN d'abord : si le royaume ne peut pas le retirer, rien n'est émis (l'ancien PIN
    // resterait valable).
    const subject = await this.mirror.subjectOf(client, userId);
    if (subject !== null) {
      try {
        await this.identity.clearPin(subject);
      } catch {
        throw new ProblemException('SERVICE_UNAVAILABLE');
      }
    }

    const code = generateCashierCode();
    const { rows } = await client.query<{ expires_at: Date }>(
      'SELECT cashier_activation_code_issue($1::uuid, $2, $3::uuid) AS expires_at',
      [userId, cashierCodeHash(userId, code, this.key), actor.principal.userId],
    );
    const expiresAt = rows[0]!.expires_at.toISOString();
    // Miroir : créé au premier code. Royaume en erreur : l'émission du code réussit (comportement
    // inchangé), le miroir reste manquant en base et le travailleur le rattrape (`staff_mirror_missing`) ;
    // toute autre erreur (base) remonte. Sinon `pin_set` retombe.
    if (subject === null) {
      try {
        await this.mirror.ensure(client, userId, false);
      } catch (error) {
        if (!(error instanceof TerminalIdentityError)) throw error;
      }
    } else
      await client.query('SELECT staff_mirror_upsert($1::uuid, $2::text, true, false)', [
        userId,
        subject,
      ]);
    await client.query("SELECT staff_session_revoke_user($1::uuid, 'ACCESS_RESENT')", [userId]);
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

  /** ADR-366 : seul `IN_PERSON` est servi ; tout autre mode d'un événement de la personne : 409,
   * rien d'émis. */
  private async assertInPerson(
    client: TxClient,
    userId: string,
    organizers: string[],
  ): Promise<void> {
    const { rows } = await client.query<{ event_id: string }>(
      `SELECT DISTINCT e.id AS event_id
         FROM role_assignment c
         JOIN event e ON (c.scope_type = 'EVENT' AND e.id = c.scope_id)
                      OR (c.scope_type = 'ORGANIZER' AND e.organizer_id = c.scope_id)
        WHERE c.user_id = $1::uuid AND c.role IN ('CASHIER', 'SUPERVISOR') AND c.revoked_at IS NULL
          AND e.organizer_id = ANY ($2::uuid[])`,
      [userId, organizers],
    );
    for (const { event_id } of rows) {
      const view = await this.cascade.resolveForEvent(client, event_id);
      if (view.cashier_access_method?.value !== 'IN_PERSON')
        throw new ProblemException('CONFLICT_STATE', {
          status: 409,
          detail: 'Seul l’envoi du code en personne est disponible : aucun code n’a été émis.',
        });
    }
  }
}
