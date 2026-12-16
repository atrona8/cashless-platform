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
import { resolveChain, type ScopeLink } from '../scope-resolver';
import { invitationBlock } from './merchant-admin-rules';
import {
  assignmentChain,
  canDisable,
  canManage,
  grantTarget,
  manages,
  managingRole,
  type GrantScope,
  type ScopedRole,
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
  type RoleAssignmentScopedRow,
  type RoleGrantInput,
  type StaffAccountCreate,
  type StaffUserCreate,
  type StaffUserDto,
  type UserAuditEntryDto,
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
 * Descendance de l'administrateur (invariant 2), en une requête : `$1` tout le prestataire (OPERATOR_ADMIN,
 * PLATFORM_ADMIN) ; sinon soi-même, les personnes créées par `$2`, celles qui ont une attribution active sur un
 * organisateur `$3`, sur un de ses événements ou sur un de ses commerçants (`party.parent_id`), ou sur un
 * commerçant `$4`. Même ensemble que `user_scope_check <> 'NONE'` (test `users-scope.spec.ts`).
 */
const VISIBLE = `($1::boolean OR u.id = $2::uuid OR u.created_by = $2::uuid OR EXISTS (
    SELECT 1 FROM role_assignment ra
      LEFT JOIN event e ON ra.scope_type = 'EVENT' AND e.id = ra.scope_id
      LEFT JOIN party m ON ra.scope_type = 'MERCHANT' AND m.id = ra.scope_id
     WHERE ra.user_id = u.id AND ra.revoked_at IS NULL
       AND ((ra.scope_type = 'ORGANIZER' AND ra.scope_id = ANY($3::uuid[]))
         OR e.organizer_id = ANY($3::uuid[]) OR m.parent_id = ANY($3::uuid[])
         OR (ra.scope_type = 'MERCHANT' AND ra.scope_id = ANY($4::uuid[])))))`;

/**
 * Portée de l'appelant (`$2`) sur la personne `target` : `'MANAGES'`, `'READS'` ou `'NONE'` (inconnue ou hors
 * périmètre : même résultat, même requête). Personne de la base : `user_scope_check` (0128). `PLATFORM_ADMIN` n'a
 * pas de prestataire de session : même sens, calculé ici (il gère les `OPERATOR_ADMIN`, lit le reste du prestataire).
 */
const scopeSql = (platform: boolean, target: string): string =>
  platform
    ? `(CASE WHEN $2::uuid IS NULL THEN 'NONE'
             WHEN EXISTS (SELECT 1 FROM role_assignment pr WHERE pr.user_id = ${target}
                          AND pr.role = 'OPERATOR_ADMIN' AND pr.revoked_at IS NULL) THEN 'MANAGES'
             WHEN EXISTS (SELECT 1 FROM app_user pu WHERE pu.id = ${target}) THEN 'READS'
             ELSE 'NONE' END)`
    : `user_scope_check($2::uuid, ${target})`;

type Scope = 'MANAGES' | 'READS' | 'NONE';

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
    const held = (role: Role, scopeType: string): string[] =>
      actor.principal.assignments
        .filter((a) => a.role === role && a.scopeType === scopeType && a.scopeId)
        .map((a) => a.scopeId!);
    const wide = actor.principal.assignments.some(
      (a) =>
        a.role === 'PLATFORM_ADMIN' || (a.role === 'OPERATOR_ADMIN' && a.scopeType === 'OPERATOR'),
    );
    return this.tx.run(operatorId, async (client) => {
      const { rows } = await client.query<AppUserRow & { position: string }>(
        `SELECT u.*, u.created_at::text AS position FROM app_user u
          WHERE ${VISIBLE}
            AND ($5::timestamptz IS NULL OR (u.created_at, u.id) > ($5::timestamptz, $6::uuid))
          ORDER BY u.created_at, u.id
          LIMIT $7`,
        [
          wide,
          actor.principal.userId,
          held('ORGANIZER_ADMIN', 'ORGANIZER'),
          held('MERCHANT_ADMIN', 'MERCHANT'),
          after?.[0] ?? null,
          after?.[1] ?? null,
          limit + 1,
        ],
      );
      const page = rows.slice(0, limit);
      const assignments = await this.activeAssignments(
        client,
        page.map((u) => u.id),
      );
      const last = page[page.length - 1];
      return {
        data: page.map((u) =>
          this.describe(actor.principal, operatorId, u, assignments.get(u.id) ?? []),
        ),
        next_cursor: rows.length > limit && last ? encodeCursor(last.position, last.id) : null,
        has_more: rows.length > limit,
      };
    });
  }

  /** Fiche d'une personne : hors descendance et inconnue rendent le même `404` (NFR-001). */
  get(operatorId: string, actor: Omit<Actor, 'audit'>, userId: string): Promise<StaffUserDto> {
    return this.tx.run(operatorId, async (client) => {
      // Première requête : la portée (même chemin de code que la personne existe ou non).
      if ((await this.scopeOf(client, actor.principal, userId)) === 'NONE') throw notFound();
      const { rows } = await client.query<AppUserRow>('SELECT * FROM app_user WHERE id = $1', [
        userId,
      ]);
      const user = rows[0];
      if (!user) throw notFound();
      const dto = this.describe(
        actor.principal,
        operatorId,
        user,
        (await this.activeAssignments(client, [user.id])).get(user.id) ?? [],
      );
      return { ...dto, recent_audit: await this.recentAudit(client, user.id) };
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
   * `createStaffInvitation` (ADR-375) : compte créé SANS mot de passe, personne enregistrée, puis lien d'invitation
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
    const { user, subject } = await this.registerInvitedAccount(
      client,
      operatorId,
      input,
      actor,
      accounts,
      onCreated,
    );
    await this.deliverInvitation(client, operatorId, user.user_id, subject, actor, accounts);
    return { user, login: input.login };
  }

  /** Premier temps de l'invitation : compte sans mot de passe et personne. Aucun lien n'est envoyé. */
  async registerInvitedAccount(
    client: TxClient,
    operatorId: string,
    input: StaffAccountCreate,
    actor: Actor,
    accounts: IdentityAccounts,
    onCreated: (subject: string) => void,
  ): Promise<{ user: StaffUserDto; subject: string }> {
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
    return { user, subject };
  }

  /**
   * Invitation avec un rôle fixé par l'appelant (MCH-08, ADR-380) : compte et personne, attribution par `grant` (qui juge
   * portée, soi-même et « qui gère qui »), puis le lien EN DERNIER : un refus de `grant` ou un échec d'envoi annule tout
   * avant qu'un lien soit parti.
   */
  async inviteWithRole(
    client: TxClient,
    operatorId: string,
    input: StaffAccountCreate,
    target: RoleGrantInput,
    actor: Actor,
    accounts: IdentityAccounts,
    onCreated: (subject: string) => void,
  ): Promise<{ user: StaffUserDto; assignment: RoleAssignmentDto }> {
    const { user, subject } = await this.registerInvitedAccount(
      client,
      operatorId,
      input,
      actor,
      accounts,
      onCreated,
    );
    const assignment = await this.grant(client, operatorId, user.user_id, target, actor);
    await this.deliverInvitation(client, operatorId, user.user_id, subject, actor, accounts);
    return { user, assignment };
  }

  /**
   * `sendUserInvitation` (UX-012, ADR-375) : renvoie le lien à l'adresse DU COMPTE, sans limite de fréquence
   * (décision du porteur). Règle « qui gère qui » de la mission E : la portée d'abord (inconnue et hors périmètre
   * rendent le même 403), jamais soi-même, puis `can_disable` (qui gère TOUS les rôles de la personne, ou l'
   * `OPERATOR_ADMIN` du prestataire). Même droit que `disableUser`, pas un de plus : une personne encore sans rôle ne
   * reçoit le renvoi que d'un `OPERATOR_ADMIN` (attribuer d'abord son rôle à la création).
   */
  async sendInvitation(
    client: TxClient,
    operatorId: string,
    userId: string,
    actor: Actor,
    accounts: IdentityAccounts,
  ): Promise<StaffUserDto> {
    if ((await this.scopeOf(client, actor.principal, userId)) === 'NONE') throw forbidden();
    const user = await this.lockUser(client, userId).catch((error: unknown) => {
      if (error instanceof ProblemException && error.code === 'NOT_FOUND') throw forbidden();
      throw error;
    });
    const assignments = (await this.activeAssignments(client, [user.id])).get(user.id) ?? [];
    const dto = this.describe(actor.principal, operatorId, user, assignments);
    const block = invitationBlock(user, dto, {
      callerId: actor.principal.userId,
      issuer: this.config.oidc.issuer,
    });
    if (block === 'SELF') throw forbidden();
    if (block === 'HAS_OTHER_MANAGERS')
      throw new ProblemException('USER_HAS_OTHER_MANAGERS', { status: 403 });
    if (block === 'DISABLED') throw conflict('Personne désactivée.');
    if (block === 'FOREIGN_ISSUER')
      throw conflict('Compte d’un autre serveur d’identité : invitation impossible.');
    if (block === 'NO_EMAIL')
      throw new ProblemException('VALIDATION_FAILED', {
        status: 422,
        detail: 'Cette personne n’a pas d’adresse e-mail.',
      });
    await this.deliverInvitation(client, operatorId, user.id, user.subject, actor, accounts);
    return dto;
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

  async grant(
    client: TxClient,
    operatorId: string,
    userId: string,
    input: RoleGrantInput,
    actor: Omit<Actor, 'role'>,
  ): Promise<RoleAssignmentDto> {
    // Forme du rôle et de la portée : sans lecture, donc sans rapport avec la personne visée.
    const target = grantTarget(input.role, input.scopeType, input.scopeId);
    // Première requête : la portée (R-23). Inconnue et hors périmètre : le même 403, la même requête.
    if ((await this.scopeOf(client, actor.principal, userId)) === 'NONE') throw forbidden();
    const user = await this.lockUser(client, userId);
    if (user.id === actor.principal.userId) throw forbidden();
    const role = canManage(
      actor.principal,
      target.role,
      await this.grantChain(client, operatorId, target),
    );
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
    const platform = actor.principal.assignments.some((a) => a.role === 'PLATFORM_ADMIN');
    // Première requête : la portée sur la personne du rôle (une attribution inconnue passe par le même chemin).
    const probe = await client.query<{ sc: Scope }>(
      `SELECT ${scopeSql(platform, 'ra.user_id')} AS sc
         FROM (SELECT $1::uuid AS id) a LEFT JOIN role_assignment ra ON ra.id = a.id`,
      [isUuid(assignmentId) ? assignmentId : null, actor.principal.userId],
    );
    if ((probe.rows[0]?.sc ?? 'NONE') === 'NONE') throw forbidden();
    const { rows } = await client.query<RoleAssignmentScopedRow>(
      `SELECT ra.*, e.organizer_id AS event_organizer_id, m.parent_id AS merchant_parent_id
         FROM role_assignment ra
         LEFT JOIN event e ON ra.scope_type = 'EVENT' AND e.id = ra.scope_id
         LEFT JOIN party m ON ra.scope_type = 'MERCHANT' AND m.id = ra.scope_id
        WHERE ra.id = $1 FOR UPDATE OF ra`,
      [assignmentId],
    );
    const before = rows[0];
    if (!before) throw forbidden();
    const role = managingRole(actor.principal, before.user_id, scopedRole(before), operatorId);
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

  /** Portée de l'appelant sur la personne : une seule requête, la première de toute route qui la juge. */
  async scopeOf(client: TxClient, principal: Principal, userId: string): Promise<Scope> {
    const platform = principal.assignments.some((a) => a.role === 'PLATFORM_ADMIN');
    const { rows } = await client.query<{ sc: Scope }>(
      `SELECT ${scopeSql(platform, '$1::uuid')} AS sc`,
      [isUuid(userId) ? userId : null, principal.userId],
    );
    return rows[0]?.sc ?? 'NONE';
  }

  /** Chaîne de la portée visée par une attribution ; objet inconnu ou d'un autre prestataire : 403 sans oracle. */
  private async grantChain(
    client: TxClient,
    operatorId: string,
    target: GrantScope,
  ): Promise<ScopeLink[]> {
    if (target.type === 'MERCHANT') {
      const { rows } = await client.query<{ parent_id: string | null }>(
        "SELECT parent_id FROM party WHERE id = $1 AND kind = 'MERCHANT'",
        [target.id],
      );
      if (!rows[0]) throw forbidden();
      return assignmentChain(
        {
          role: '',
          scopeType: 'MERCHANT',
          scopeId: target.id,
          merchantParentId: rows[0].parent_id,
        },
        operatorId,
      );
    }
    try {
      return await resolveChain(client, target);
    } catch (error) {
      if (error instanceof ProblemException && error.code === 'NOT_FOUND') throw forbidden();
      throw error;
    }
  }

  /** `managed`, `can_disable` et `managed` de chaque rôle : calculés ici, jamais par l'écran (E5, R-27). */
  describe(
    principal: Principal,
    operatorId: string,
    user: AppUserRow,
    rows: RoleAssignmentScopedRow[],
  ): StaffUserDto {
    const flags = rows.map((r) => manages(principal, user.id, scopedRole(r), operatorId));
    const dto = staffUserDto(user, rows);
    dto.role_assignments.forEach((a, i) => {
      a.managed = flags[i]!;
    });
    dto.managed = flags.some(Boolean);
    dto.kc_sync_pending = user.kc_sync_pending;
    dto.can_disable = canDisable(principal, {
      userId: user.id,
      roles: rows.map((r, i) => ({ role: r.role, managed: flags[i]! })),
    });
    return dto;
  }

  /** Les 10 dernières lignes d'audit qui concernent la personne : jamais `before`, `after` ni secret. */
  private async recentAudit(client: TxClient, userId: string): Promise<UserAuditEntryDto[]> {
    const { rows } = await client.query<UserAuditEntryDto>(
      `SELECT l.action, l.occurred_at AS at, a.display_name AS actor_display_name
         FROM audit_log l LEFT JOIN app_user a ON a.id = l.actor_id
        WHERE (l.object_type = 'app_user' AND l.object_id = $1::text)
           OR (l.object_type = 'role_assignment'
               AND (l.object_id IN (SELECT ra.id::text FROM role_assignment ra WHERE ra.user_id = ($1::text)::uuid)
                    OR l.before ->> 'user_id' = $1::text))
        ORDER BY l.occurred_at DESC, l.id DESC LIMIT 10`,
      [userId],
    );
    return rows;
  }

  async lockUser(client: TxClient, userId: string): Promise<AppUserRow> {
    if (!isUuid(userId)) throw notFound();
    const { rows } = await client.query<AppUserRow>(
      'SELECT * FROM app_user WHERE id = $1 FOR UPDATE',
      [userId],
    );
    if (!rows[0]) throw notFound();
    return rows[0];
  }

  async activeAssignments(
    client: TxClient,
    userIds: string[],
  ): Promise<Map<string, RoleAssignmentScopedRow[]>> {
    const byUser = new Map<string, RoleAssignmentScopedRow[]>();
    if (userIds.length === 0) return byUser;
    const { rows } = await client.query<RoleAssignmentScopedRow>(
      `SELECT ra.*, e.organizer_id AS event_organizer_id, m.parent_id AS merchant_parent_id
         FROM role_assignment ra
         LEFT JOIN event e ON ra.scope_type = 'EVENT' AND e.id = ra.scope_id
         LEFT JOIN party m ON ra.scope_type = 'MERCHANT' AND m.id = ra.scope_id
        WHERE ra.user_id = ANY($1::uuid[]) AND ra.revoked_at IS NULL ORDER BY ra.granted_at, ra.id`,
      [userIds],
    );
    for (const row of rows) byUser.set(row.user_id, [...(byUser.get(row.user_id) ?? []), row]);
    return byUser;
  }
}

/** Ligne de rôle → forme de `role-rules` (chaîne bâtie sans autre requête). */
export const scopedRole = (r: RoleAssignmentScopedRow): ScopedRole => ({
  role: r.role,
  scopeType: r.scope_type,
  scopeId: r.scope_id,
  eventOrganizerId: r.event_organizer_id,
  merchantParentId: r.merchant_parent_id,
});
