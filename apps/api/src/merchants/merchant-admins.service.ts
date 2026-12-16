// Administrateurs du commerçant par le `MERCHANT_ADMIN` (MCH-08, mission AU, WP16, ADR-380, OP-N351). Liste, invitation
// par lien, relance et retrait appellent `UsersService` (aucune règle de droit recopiée) avec une portée restreinte au
// commerçant de l'appelant : `assertInScope` d'abord (le même 404 hors portée, inconnu ou d'un autre prestataire), puis
// une attribution `MERCHANT_ADMIN` active de CE commerçant (sinon le même 404). La réponse est une liste blanche :
// jamais e-mail, téléphone, sujet ni identifiant de personne. Commerçant INTERNE : « pas d'administrateur propre »
// (ADR-284, décision du porteur du 16/12/2026) : le même 404 qu'un commerçant inconnu, contrôlé dans `scope`, la seule
// entrée des quatre routes (aucune ne peut l'oublier).
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config';
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import type { IdentityAccounts } from '../identity/staff-accounts/identity-accounts';
import {
  activeAdminsExcluding,
  canRemoveLastGuard,
  invitationBlock,
  lockMerchantAdmins,
} from '../identity/users/merchant-admin-rules';
import { manages } from '../identity/users/role-rules';
import {
  isUuid,
  type AppUserRow,
  type RoleAssignmentDto,
  type StaffAccountCreate,
} from '../identity/users/users.dto';
import { scopedRole, UsersService } from '../identity/users/users.service';
import { notFound, type PageRequest } from '../organization/platform/platform.dto';
import type { TenantActor } from '../organization/tenant/tenant-access';
import { MerchantsService } from './merchants.service';

interface AdminAssignment {
  id: string;
  user_id: string;
  granted_at: Date;
  display_name: string;
}

export interface MerchantAdminView {
  assignment_id: string;
  display_name: string;
  granted_at: string;
  is_self: boolean;
  can_remove: boolean;
  can_resend_invitation: boolean;
}

@Injectable()
export class MerchantAdminsService {
  constructor(
    private readonly merchants: MerchantsService,
    private readonly users: UsersService,
    @Inject(APP_CONFIG) private readonly config: Pick<AppConfig, 'oidc'>,
  ) {}

  /** `limit + 1` administrateurs actifs, par date d'attribution, avec ce que l'appelant peut faire sur chaque ligne. */
  async list(
    client: TxClient,
    actor: TenantActor,
    merchantId: string,
    page: PageRequest,
  ): Promise<MerchantAdminView[]> {
    await this.scope(client, actor, merchantId);
    const { rows } = await client.query<AdminAssignment>(
      `SELECT ra.id, ra.user_id, ra.granted_at, u.display_name
         FROM role_assignment ra JOIN app_user u ON u.id = ra.user_id
        WHERE ra.role = 'MERCHANT_ADMIN' AND ra.scope_type = 'MERCHANT' AND ra.scope_id = $1
          AND ra.operator_id = $2 AND ra.revoked_at IS NULL AND u.status = 'ACTIVE'
        ORDER BY ra.granted_at, ra.id
        OFFSET $3 LIMIT $4`,
      [merchantId, actor.operatorId, page.offset, page.limit + 1],
    );
    return this.view(client, actor, merchantId, rows);
  }

  /** Une ligne, telle que la liste la rendrait. */
  async row(
    client: TxClient,
    actor: TenantActor,
    merchantId: string,
    assignmentId: string,
  ): Promise<MerchantAdminView> {
    const found = await this.find(client, actor, merchantId, assignmentId);
    return (await this.view(client, actor, merchantId, [found]))[0]!;
  }

  /** `inviteMerchantAdmin` : le rôle et la portée viennent du chemin, jamais du corps. */
  async invite(
    client: TxClient,
    actor: TenantActor,
    merchantId: string,
    input: StaffAccountCreate,
    accounts: IdentityAccounts,
    onCreated: (subject: string) => void,
  ): Promise<MerchantAdminView> {
    await this.scope(client, actor, merchantId);
    const { assignment } = await this.users.inviteWithRole(
      client,
      actor.operatorId,
      input,
      { role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: merchantId },
      actor,
      accounts,
      onCreated,
    );
    return this.row(client, actor, merchantId, assignment.assignment_id);
  }

  /** `resendMerchantAdminInvitation` : mêmes refus que `sendUserInvitation`, sur la personne de l'attribution. */
  async resend(
    client: TxClient,
    actor: TenantActor,
    merchantId: string,
    assignmentId: string,
    accounts: IdentityAccounts,
  ): Promise<MerchantAdminView> {
    const found = await this.find(client, actor, merchantId, assignmentId);
    await this.users.sendInvitation(client, actor.operatorId, found.user_id, actor, accounts);
    return this.row(client, actor, merchantId, assignmentId);
  }

  /** `removeMerchantAdmin` : révoque l'attribution, jamais la dernière ; le compte et les autres rôles restent. */
  async remove(
    client: TxClient,
    actor: TenantActor,
    merchantId: string,
    assignmentId: string,
  ): Promise<MerchantAdminView> {
    const found = await this.find(client, actor, merchantId, assignmentId);
    if (found.user_id === actor.principal.userId) throw new ProblemException('FORBIDDEN');
    await lockMerchantAdmins(client, merchantId);
    if (!canRemoveLastGuard(await activeAdminsExcluding(client, merchantId, assignmentId)))
      throw new ProblemException('CONFLICT_STATE', {
        status: 409,
        detail: 'Dernier administrateur actif du commerçant : retrait impossible.',
      });
    const revoked: RoleAssignmentDto = await this.users.revoke(
      client,
      actor.operatorId,
      assignmentId,
      actor,
    );
    return {
      assignment_id: revoked.assignment_id,
      display_name: found.display_name,
      granted_at: found.granted_at.toISOString(),
      is_self: false,
      can_remove: false,
      can_resend_invitation: false,
    };
  }

  /**
   * Portée de l'appelant, puis type du commerçant : un commerçant interne (une participation `INTERNAL`, aucune
   * `EXTERNAL`) n'a pas d'administrateur propre : `404` identique à l'inconnu. Sans participation, il n'est pas interne
   * (décision du porteur du 16/12/2026, OP-N352), à la différence de `vendor_admin_allowed` (0128).
   */
  async scope(client: TxClient, actor: TenantActor, merchantId: string): Promise<void> {
    this.merchants.assertInScope(actor, merchantId);
    const { rows } = await client.query<{ internal: boolean }>(
      `SELECT (EXISTS (SELECT 1 FROM merchant_participation WHERE merchant_id = $1 AND link_type = 'INTERNAL')
               AND NOT EXISTS (SELECT 1 FROM merchant_participation
                                WHERE merchant_id = $1 AND link_type = 'EXTERNAL')) AS internal`,
      [merchantId],
    );
    if (rows[0]?.internal === true) throw notFound();
  }

  /** Attribution `MERCHANT_ADMIN` active de CE commerçant ; sinon le même 404 (autre, retirée, désactivée, inconnue). */
  private async find(
    client: TxClient,
    actor: TenantActor,
    merchantId: string,
    assignmentId: string,
  ): Promise<AdminAssignment> {
    await this.scope(client, actor, merchantId);
    if (!isUuid(assignmentId)) throw notFound();
    const { rows } = await client.query<AdminAssignment>(
      `SELECT ra.id, ra.user_id, ra.granted_at, u.display_name
         FROM role_assignment ra JOIN app_user u ON u.id = ra.user_id
        WHERE ra.id = $1 AND ra.role = 'MERCHANT_ADMIN' AND ra.scope_type = 'MERCHANT'
          AND ra.scope_id = $2 AND ra.operator_id = $3 AND ra.revoked_at IS NULL
          AND u.status = 'ACTIVE'`,
      [assignmentId, merchantId, actor.operatorId],
    );
    if (!rows[0]) throw notFound();
    return rows[0];
  }

  /** Lignes de la liste : `activeAssignments` lu une fois, indicateurs par les mêmes fonctions que les opérations. */
  private async view(
    client: TxClient,
    actor: TenantActor,
    merchantId: string,
    rows: AdminAssignment[],
  ): Promise<MerchantAdminView[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.user_id);
    const { rows: people } = await client.query<AppUserRow>(
      'SELECT * FROM app_user WHERE id = ANY($1::uuid[])',
      [ids],
    );
    const byId = new Map(people.map((p) => [p.id, p]));
    const assignments = await this.users.activeAssignments(client, ids);
    // Administrateurs actifs du commerçant entier (pas de la page) : retirer l'un en laisse `total - 1`.
    const total = await activeAdminsExcluding(client, merchantId, null);
    return rows.map((row) => {
      const user = byId.get(row.user_id)!;
      const mine = assignments.get(user.id) ?? [];
      const dto = this.users.describe(actor.principal, actor.operatorId, user, mine);
      const own = mine.find((a) => a.id === row.id);
      const self = user.id === actor.principal.userId;
      const managed =
        own !== undefined && manages(actor.principal, user.id, scopedRole(own), actor.operatorId);
      return {
        assignment_id: row.id,
        display_name: row.display_name,
        granted_at: row.granted_at.toISOString(),
        is_self: self,
        can_remove: managed && !self && canRemoveLastGuard(total - 1),
        can_resend_invitation:
          invitationBlock(user, dto, {
            callerId: actor.principal.userId,
            issuer: this.config.oidc.issuer,
          }) === null,
      };
    });
  }
}
