// Personnes du personnel et attributions de rôles (FR-006, FR-008, contrat « Personnes »). Les écritures reçoivent
// le client de la transaction métier (IdempotentTx) : travail et audit sont validés ou annulés ensemble. Les
// lectures ouvrent leur transaction cloisonnée par le prestataire du chemin.
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../config/config';
import {
  generateTemporaryPassword,
  IdentityAccountError,
  type IdentityAccounts,
} from '../staff-accounts/identity-accounts';
import { AuditService, type AuditContext } from '../../audit/audit.service';
import { TenantTx, type TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import { isSqlError } from '../../errors/sqlstate-map';
import type { Principal, Role } from '../principal';
import { resolveChain } from '../scope-resolver';
import {
  administeredOrganizers,
  canGrant,
  GRANTABLE_ROLES,
  grantTarget,
  type GrantableRole,
  type GrantScope,
} from './role-rules';
import {
  assignmentDto,
  decodeCursor,
  encodeCursor,
  isUuid,
  staffUserDto,
  type AppUserRow,
  type RoleAssignmentDto,
  type RoleAssignmentRow,
  type RoleGrantInput,
  type StaffAccountCreate,
  type StaffUserCreate,
  type StaffUserDto,
} from './users.dto';

export interface UserPage {
  data: StaffUserDto[];
  next_cursor: string | null;
  has_more: boolean;
}

/** Qui agit : la personne et le rôle d'administration qu'elle exerce pour cette requête. */
export interface Actor {
  principal: Principal;
  role: Role;
  audit: AuditContext;
}

const conflict = (detail: string): ProblemException =>
  new ProblemException('CONFLICT_STATE', { status: 409, detail });
const forbidden = (detail?: string): ProblemException =>
  new ProblemException('FORBIDDEN', { detail });
const notFound = (): ProblemException => new ProblemException('NOT_FOUND');

/** SQLSTATE d'une erreur `pg`, sinon undefined. */
const sqlstate = (error: unknown): string | undefined =>
  isSqlError(error) ? error.code : undefined;

/** Erreur du serveur d'identité traduite pour l'appelant ; toute autre erreur passe telle quelle. */
function accountProblem(error: unknown): unknown {
  if (!(error instanceof IdentityAccountError)) return error;
  if (error.kind === 'EXISTS')
    return conflict('Un compte existe déjà avec cet identifiant sur le serveur d’identité.');
  if (error.kind === 'REJECTED')
    return new ProblemException('VALIDATION_FAILED', {
      status: 400,
      detail: 'Compte refusé par le serveur d’identité.',
    });
  return new ProblemException('SERVICE_UNAVAILABLE');
}

/**
 * Visibilité : tout le prestataire si `$1` est NULL ; sinon (ORGANIZER_ADMIN) les personnes qui ont une attribution
 * active sur un des organisateurs `$1`, sur un de leurs événements ou sur un commerçant qui y participe, celles
 * créées par `$2`, et les personnes sans attribution créées par un administrateur de ces organisateurs : tout
 * administrateur voit tout le personnel (ADR-359).
 */
const VISIBLE = `($1::uuid[] IS NULL OR u.created_by = $2::uuid OR EXISTS (
    SELECT 1 FROM role_assignment ra LEFT JOIN event e ON ra.scope_type = 'EVENT' AND e.id = ra.scope_id
     WHERE ra.user_id = u.id AND ra.revoked_at IS NULL
       AND ((ra.scope_type = 'ORGANIZER' AND ra.scope_id = ANY($1::uuid[])) OR e.organizer_id = ANY($1::uuid[])
            OR (ra.scope_type = 'MERCHANT' AND EXISTS (
                  SELECT 1 FROM merchant_participation mp JOIN event pe ON pe.id = mp.event_id
                   WHERE mp.merchant_id = ra.scope_id AND pe.organizer_id = ANY($1::uuid[])))))
  OR (NOT EXISTS (SELECT 1 FROM role_assignment x WHERE x.user_id = u.id AND x.revoked_at IS NULL)
      AND EXISTS (SELECT 1 FROM role_assignment c
                   WHERE c.user_id = u.created_by AND c.revoked_at IS NULL AND c.role = 'ORGANIZER_ADMIN'
                     AND c.scope_type = 'ORGANIZER' AND c.scope_id = ANY($1::uuid[]))))`;

@Injectable()
export class UsersService {
  constructor(
    private readonly tx: TenantTx,
    private readonly audit: AuditService,
    @Inject(APP_CONFIG) private readonly config: Pick<AppConfig, 'oidc'>,
  ) {}

  // ------------------------------------------------------------------ Lectures

  list(
    operatorId: string,
    actor: Omit<Actor, 'audit'>,
    cursor: string | undefined,
    limit: number,
  ): Promise<UserPage> {
    const after = decodeCursor(cursor);
    return this.tx.run(operatorId, async (client) => {
      const { rows } = await client.query<AppUserRow & { position: string }>(
        `SELECT u.*, u.created_at::text AS position FROM app_user u
          WHERE ${VISIBLE}
            AND ($3::timestamptz IS NULL OR (u.created_at, u.id) > ($3::timestamptz, $4::uuid))
          ORDER BY u.created_at, u.id
          LIMIT $5`,
        [...this.visibility(actor), after?.[0] ?? null, after?.[1] ?? null, limit + 1],
      );
      const page = rows.slice(0, limit);
      const assignments = await this.activeAssignments(
        client,
        page.map((u) => u.id),
      );
      const last = page[page.length - 1];
      return {
        data: page.map((u) => staffUserDto(u, assignments.get(u.id) ?? [])),
        next_cursor: rows.length > limit && last ? encodeCursor(last.position, last.id) : null,
        has_more: rows.length > limit,
      };
    });
  }

  get(operatorId: string, actor: Omit<Actor, 'audit'>, userId: string): Promise<StaffUserDto> {
    if (!isUuid(userId)) throw notFound();
    return this.tx.run(operatorId, async (client) => {
      const { rows } = await client.query<AppUserRow>(
        `SELECT u.* FROM app_user u WHERE ${VISIBLE} AND u.id = $3`,
        [...this.visibility(actor), userId],
      );
      const user = rows[0];
      if (!user) throw notFound();
      return staffUserDto(
        user,
        (await this.activeAssignments(client, [user.id])).get(user.id) ?? [],
      );
    });
  }

  // ------------------------------------------------------------------ Écritures (transaction métier)

  async create(
    client: TxClient,
    operatorId: string,
    input: StaffUserCreate,
    actor: Actor,
  ): Promise<StaffUserDto> {
    let user: AppUserRow;
    try {
      const { rows } = await client.query<AppUserRow>(
        `INSERT INTO app_user (operator_id, issuer, subject, email, phone, display_name, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [
          operatorId,
          input.issuer,
          input.subject,
          input.email,
          input.phone,
          input.displayName,
          actor.principal.userId,
        ],
      );
      user = rows[0]!;
    } catch (error) {
      if (sqlstate(error) === '23505') throw conflict('Personne déjà connue (émetteur, sujet).');
      throw error;
    }
    const dto = staffUserDto(user, []);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId,
      action: 'USER_CREATED',
      objectType: 'app_user',
      objectId: user.id,
      after: dto,
    });
    return dto;
  }

  /**
   * `createStaffAccount` (ADR-346) : compte créé sur le serveur d'identité (émetteur des jetons que l'API accepte), puis
   * `create` comme `createUser`. `onCreated` reçoit l'identifiant du compte dès sa création, pour la compensation.
   * Le mot de passe provisoire n'est rendu qu'ici : ni audit, ni journal, ni registre d'idempotence.
   */
  async createAccount(
    client: TxClient,
    operatorId: string,
    input: StaffAccountCreate,
    actor: Actor,
    accounts: IdentityAccounts,
    onCreated: (subject: string) => void,
  ): Promise<{ user: StaffUserDto; login: string; temporary_password: string }> {
    const temporaryPassword = generateTemporaryPassword();
    let subject: string;
    try {
      ({ subject } = await accounts.create({
        login: input.login,
        email: input.email,
        displayName: input.displayName,
        temporaryPassword,
      }));
    } catch (error) {
      throw accountProblem(error);
    }
    onCreated(subject);
    const user = await this.create(
      client,
      operatorId,
      {
        issuer: this.config.oidc.issuer,
        subject,
        displayName: input.displayName,
        email: input.email,
        phone: input.phone,
      },
      actor,
    );
    return { user, login: input.login, temporary_password: temporaryPassword };
  }

  /**
   * `createStaffInvitation` (ADR-360) : compte créé SANS mot de passe, personne enregistrée, puis lien d'invitation
   * envoyé par le serveur d'identité. Envoi impossible : `503`, rien ne reste (le contrôleur supprime le compte).
   */
  async createInvitation(
    client: TxClient,
    operatorId: string,
    input: StaffAccountCreate,
    actor: Actor,
    accounts: IdentityAccounts,
    onCreated: (subject: string) => void,
  ): Promise<{ user: StaffUserDto; login: string }> {
    if (input.email === null)
      throw new ProblemException('VALIDATION_FAILED', {
        status: 422,
        detail: 'Une invitation par lien demande une adresse e-mail.',
      });
    let subject: string;
    try {
      ({ subject } = await accounts.create({
        login: input.login,
        email: input.email,
        displayName: input.displayName,
      }));
    } catch (error) {
      throw accountProblem(error);
    }
    onCreated(subject);
    const user = await this.create(
      client,
      operatorId,
      {
        issuer: this.config.oidc.issuer,
        subject,
        displayName: input.displayName,
        email: input.email,
        phone: input.phone,
      },
      actor,
    );
    await this.deliverInvitation(client, operatorId, user.user_id, subject, actor, accounts);
    return { user, login: input.login };
  }

  /**
   * `sendUserInvitation` (UX-012, ADR-360) : renvoie le lien à l'adresse DU COMPTE, sans limite de fréquence
   * (décision du porteur). Un ORGANIZER_ADMIN ne l'envoie qu'à son propre personnel, comme pour la désactivation.
   */
  async sendInvitation(
    client: TxClient,
    operatorId: string,
    userId: string,
    actor: Actor,
    accounts: IdentityAccounts,
  ): Promise<StaffUserDto> {
    const user = await this.lockUser(client, userId);
    if (actor.role === 'ORGANIZER_ADMIN') await this.assertOwnStaff(client, user.id, actor);
    if (user.status !== 'ACTIVE') throw conflict('Personne désactivée.');
    if (user.issuer !== this.config.oidc.issuer)
      throw conflict('Compte d’un autre serveur d’identité : invitation impossible.');
    if (user.email === null)
      throw new ProblemException('VALIDATION_FAILED', {
        status: 422,
        detail: 'Cette personne n’a pas d’adresse e-mail.',
      });
    await this.deliverInvitation(client, operatorId, user.id, user.subject, actor, accounts);
    const assignments = (await this.activeAssignments(client, [user.id])).get(user.id) ?? [];
    return staffUserDto(user, assignments);
  }

  private async deliverInvitation(
    client: TxClient,
    operatorId: string,
    userId: string,
    subject: string,
    actor: Actor,
    accounts: IdentityAccounts,
  ): Promise<void> {
    try {
      await accounts.sendInvitation(subject);
    } catch (error) {
      throw accountProblem(error);
    }
    await this.audit.record(client, {
      ...actor.audit,
      operatorId,
      action: 'USER_INVITATION_SENT',
      objectType: 'app_user',
      objectId: userId,
    });
  }

  async disable(
    client: TxClient,
    operatorId: string,
    userId: string,
    actor: Actor,
  ): Promise<StaffUserDto> {
    const before = await this.lockUser(client, userId);
    if (actor.role === 'ORGANIZER_ADMIN') await this.assertOwnStaff(client, before.id, actor);
    if (before.status === 'DISABLED') throw conflict('Personne déjà désactivée.');
    let after: AppUserRow;
    try {
      const { rows } = await client.query<AppUserRow>(
        `UPDATE app_user SET status = 'DISABLED', disabled_at = clock_timestamp() WHERE id = $1 RETURNING *`,
        [userId],
      );
      after = rows[0]!;
    } catch (error) {
      // Garde de la base : dernier administrateur de la plateforme.
      if (sqlstate(error) === 'CL001')
        throw forbidden('Dernier administrateur de la plateforme : désactivation interdite.');
      throw error;
    }
    const assignments = (await this.activeAssignments(client, [userId])).get(userId) ?? [];
    const dto = staffUserDto(after, assignments);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId,
      action: 'USER_DISABLED',
      objectType: 'app_user',
      objectId: userId,
      before: staffUserDto(before, assignments),
      after: dto,
    });
    return dto;
  }

  async grant(
    client: TxClient,
    operatorId: string,
    userId: string,
    input: RoleGrantInput,
    actor: Omit<Actor, 'role'>,
  ): Promise<RoleAssignmentDto> {
    const target = grantTarget(input.role, input.scopeType, input.scopeId);
    const user = await this.lockUser(client, userId);
    if (user.id === actor.principal.userId)
      throw forbidden('Attribution d’un rôle à soi-même interdite.');
    const role = canGrant(actor.principal, target.role, await resolveChain(client, target));
    if (!role) throw forbidden();
    if (user.status !== 'ACTIVE') throw conflict('Personne désactivée.');
    let assignment: RoleAssignmentRow;
    try {
      const { rows } = await client.query<RoleAssignmentRow>(
        `INSERT INTO role_assignment (user_id, role, scope_type, scope_id, granted_by)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [userId, target.role, target.type, target.id, actor.principal.userId],
      );
      assignment = rows[0]!;
    } catch (error) {
      if (sqlstate(error) === '23505') throw conflict('Attribution déjà active.');
      throw error;
    }
    const dto = assignmentDto(assignment);
    await this.audit.record(client, {
      ...actor.audit,
      actorRole: role,
      operatorId,
      action: 'ROLE_GRANTED',
      objectType: 'role_assignment',
      objectId: assignment.id,
      after: dto,
    });
    return dto;
  }

  async revoke(
    client: TxClient,
    operatorId: string,
    assignmentId: string,
    actor: Omit<Actor, 'role'>,
  ): Promise<RoleAssignmentDto> {
    if (!isUuid(assignmentId)) throw notFound();
    const { rows } = await client.query<RoleAssignmentRow>(
      'SELECT * FROM role_assignment WHERE id = $1 FOR UPDATE',
      [assignmentId],
    );
    const before = rows[0];
    if (!before) throw notFound();
    if (before.user_id === actor.principal.userId)
      throw forbidden('Retrait de sa propre attribution interdit.');
    if (!(GRANTABLE_ROLES as readonly string[]).includes(before.role)) throw forbidden();
    const chain = await resolveChain(client, {
      type: before.scope_type as GrantScope['type'],
      id: before.scope_id!,
    });
    const role = canGrant(actor.principal, before.role as GrantableRole, chain);
    if (!role) throw forbidden();
    if (before.revoked_at !== null) throw conflict('Attribution déjà retirée.');
    let after: RoleAssignmentRow;
    try {
      const updated = await client.query<RoleAssignmentRow>(
        `UPDATE role_assignment SET revoked_at = clock_timestamp(), revoked_by = $2 WHERE id = $1 RETURNING *`,
        [assignmentId, actor.principal.userId],
      );
      after = updated.rows[0]!;
    } catch (error) {
      if (sqlstate(error) === 'CL001')
        throw forbidden('Dernier administrateur de la plateforme : retrait interdit.');
      throw error;
    }
    const dto = assignmentDto(after);
    await this.audit.record(client, {
      ...actor.audit,
      actorRole: role,
      operatorId,
      action: 'ROLE_REVOKED',
      objectType: 'role_assignment',
      objectId: assignmentId,
      before: assignmentDto(before),
      after: dto,
    });
    return dto;
  }

  /** Administrateur de la plateforme : créé par `create_platform_admin` (contrôle et audit en base). */
  createPlatformAdmin(input: StaffUserCreate, actor: Omit<Actor, 'role'>): Promise<StaffUserDto> {
    return this.tx.withoutTenant(async (client) => {
      try {
        const { rows } = await client.query<{ admin: StaffUserDto }>(
          'SELECT create_platform_admin($1, $2, $3, $4, $5, $6, $7, $8) AS admin',
          [
            actor.principal.userId,
            input.issuer,
            input.subject,
            input.displayName,
            input.email,
            input.phone,
            actor.audit.origin,
            actor.audit.requestId,
          ],
        );
        return rows[0]!.admin;
      } catch (error) {
        if (sqlstate(error) === 'CL001') throw forbidden();
        if (sqlstate(error) === '23505') throw conflict('Personne déjà connue (émetteur, sujet).');
        throw error;
      }
    });
  }

  // ------------------------------------------------------------------ Aides

  /** Paramètres `$1`, `$2` de VISIBLE : restriction seulement pour un ORGANIZER_ADMIN. */
  private visibility(actor: Omit<Actor, 'audit'>): [string[] | null, string | null] {
    return actor.role === 'ORGANIZER_ADMIN'
      ? [administeredOrganizers(actor.principal), actor.principal.userId]
      : [null, null];
  }

  /**
   * `disableUser` par un ORGANIZER_ADMIN (ADR-359) : seulement une personne qu'il voit, qui n'est pas lui, et dont
   * chaque attribution active est une qu'il pourrait retirer lui-même, sans travail pour un autre organisateur.
   * La désactivation coupe tout le compte : sinon il retire ses propres rôles (`403`).
   */
  private async assertOwnStaff(client: TxClient, userId: string, actor: Actor): Promise<void> {
    const organizers = administeredOrganizers(actor.principal);
    const { rowCount } = await client.query(
      `SELECT 1 FROM app_user u WHERE ${VISIBLE} AND u.id = $3`,
      [...this.visibility(actor), userId],
    );
    if (!rowCount) throw notFound();
    if (userId === actor.principal.userId)
      throw forbidden('Désactivation de son propre compte interdite.');
    const outside = forbidden(
      'Cette personne a un rôle hors de votre organisation : retirez seulement vos attributions.',
    );
    for (const a of (await this.activeAssignments(client, [userId])).get(userId) ?? []) {
      if (!(GRANTABLE_ROLES as readonly string[]).includes(a.role)) throw outside;
      const scope = { type: a.scope_type as GrantScope['type'], id: a.scope_id! };
      const chain = await resolveChain(client, scope);
      if (!canGrant(actor.principal, a.role as GrantableRole, chain)) throw outside;
      if (scope.type !== 'MERCHANT') continue;
      const elsewhere = await client.query(
        `SELECT 1 FROM merchant_participation mp JOIN event e ON e.id = mp.event_id
          WHERE mp.merchant_id = $1 AND e.organizer_id <> ALL($2::uuid[]) LIMIT 1`,
        [scope.id, organizers],
      );
      if (elsewhere.rowCount) throw outside;
    }
  }

  private async lockUser(client: TxClient, userId: string): Promise<AppUserRow> {
    if (!isUuid(userId)) throw notFound();
    const { rows } = await client.query<AppUserRow>(
      'SELECT * FROM app_user WHERE id = $1 FOR UPDATE',
      [userId],
    );
    if (!rows[0]) throw notFound();
    return rows[0];
  }

  private async activeAssignments(
    client: TxClient,
    userIds: string[],
  ): Promise<Map<string, RoleAssignmentRow[]>> {
    const byUser = new Map<string, RoleAssignmentRow[]>();
    if (userIds.length === 0) return byUser;
    const { rows } = await client.query<RoleAssignmentRow>(
      `SELECT * FROM role_assignment WHERE user_id = ANY($1::uuid[]) AND revoked_at IS NULL ORDER BY granted_at, id`,
      [userIds],
    );
    for (const row of rows) byUser.set(row.user_id, [...(byUser.get(row.user_id) ?? []), row]);
    return byUser;
  }
}
