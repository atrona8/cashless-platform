// Désactiver et réactiver une personne du personnel (mission E, WP05 ; FR-007, NFR-001, NFR-003, R-07, R-21). La base
// fait foi : état, audit et fermeture des sessions de terminal sont écrits dans la transaction métier ; le serveur
// d'identité (royaume `cashless`) suit APRÈS la validation, au mieux, jamais avant ; le royaume des terminaux suit par le
// travailleur de rapprochement (staff-mirror-reconcile.worker.ts). Un échec du serveur d'identité n'annule rien : le
// principal est relu en base à chaque requête (une personne désactivée reçoit 401 à la requête suivante).
// Réactivation : la marque `kc_sync_pending` est posée dans la transaction (RISK-2, mission AU), le travailleur
// `staff-mirror-reconcile` rejoue la réactivation dans le royaume `cashless` si l'appel d'ici n'a pas abouti.
// À FAIRE RELIRE PAR UNE PERSONNE (droits : qui peut désactiver, sans oracle, sans lister les autres gestionnaires).
import { Inject, Injectable, Logger } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../config/config';
import { AuditService } from '../../audit/audit.service';
import type { TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import { isSqlError } from '../../errors/sqlstate-map';
import type { IdentityAccounts } from '../staff-accounts/identity-accounts';
import type { TerminalIdentity } from '../staff-accounts/terminal-identity';
import {
  staffUserDto,
  type AppUserRow,
  type RoleAssignmentScopedRow,
  type StaffUserDto,
} from './users.dto';
import { scopedRole, UsersService, type Actor } from './users.service';

/** Ce que le contrôleur fait APRÈS la validation de la transaction : suivre sur le serveur d'identité. */
export interface LifecycleOutcome {
  user: StaffUserDto;
  /** Compte du royaume `cashless` à suivre (émetteur de l'API) ; `null` si la personne n'en a pas. */
  follow: { subject: string; enabled: boolean; platformAdmin: boolean } | null;
  /** Sujet du compte miroir du royaume des terminaux (`staff_mirror_subject`), `null` sans miroir (ADR-365). */
  terminalSubject: string | null;
  enabled: boolean;
}

const forbidden = (): ProblemException => new ProblemException('FORBIDDEN');
const conflict = (detail: string): ProblemException =>
  new ProblemException('CONFLICT_STATE', { status: 409, detail });

const sqlstate = (error: unknown): string | undefined =>
  isSqlError(error) ? error.code : undefined;

@Injectable()
export class UserLifecycleService {
  private readonly logger = new Logger('UserLifecycle');

  constructor(
    private readonly users: UsersService,
    private readonly audit: AuditService,
    @Inject(APP_CONFIG) private readonly config: Pick<AppConfig, 'oidc'>,
  ) {}

  /**
   * Droit commun de la désactivation et de la réactivation, jugé en base : la portée d'abord (inconnue et hors périmètre
   * rendent le même 403, la même requête), jamais soi-même, puis `canDisable` (fonction unique, aussi celle de la
   * liste). Le refus ne nomme ni les autres rôles ni les autres gestionnaires.
   */
  private async judge(
    client: TxClient,
    operatorId: string,
    userId: string,
    actor: Actor,
  ): Promise<{ user: AppUserRow; rows: RoleAssignmentScopedRow[] }> {
    if ((await this.users.scopeOf(client, actor.principal, userId)) === 'NONE') throw forbidden();
    const user = await this.users.lockUser(client, userId).catch((error: unknown) => {
      if (error instanceof ProblemException && error.code === 'NOT_FOUND') throw forbidden();
      throw error;
    });
    if (user.id === actor.principal.userId) throw forbidden();
    const rows = (await this.users.activeAssignments(client, [userId])).get(userId) ?? [];
    const dto = this.users.describe(actor.principal, operatorId, user, rows);
    if (!dto.can_disable) {
      // `canDisable` est la seule règle ; ici seulement pour ne jamais diverger de la liste.
      throw new ProblemException('USER_HAS_OTHER_MANAGERS', { status: 403 });
    }
    return { user, rows };
  }

  async disable(
    client: TxClient,
    operatorId: string,
    userId: string,
    actor: Actor,
  ): Promise<LifecycleOutcome> {
    const { user: before, rows } = await this.judge(client, operatorId, userId, actor);
    if (before.status === 'DISABLED') throw conflict('Personne déjà désactivée.');
    let after: AppUserRow;
    try {
      const { rows: updated } = await client.query<AppUserRow>(
        `UPDATE app_user SET status = 'DISABLED', disabled_at = clock_timestamp()
          WHERE id = $1 RETURNING *`,
        [userId],
      );
      after = updated[0]!;
    } catch (error) {
      // CL001 : dernier administrateur de la plateforme ; CL086 (dernier OPERATOR_ADMIN) est déjà un 409.
      if (sqlstate(error) === 'CL001')
        throw conflict('Dernier administrateur de la plateforme : désactivation interdite.');
      throw error;
    }
    await client.query('SELECT staff_session_revoke_user($1::uuid, $2::text)', [
      userId,
      'USER_DISABLED',
    ]);
    const dto = this.users.describe(actor.principal, operatorId, after, rows);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId,
      action: 'USER_DISABLED',
      objectType: 'app_user',
      objectId: userId,
      before: staffUserDto(before, rows),
      after: staffUserDto(after, rows),
    });
    return {
      user: dto,
      follow: this.follow(after, rows, false),
      terminalSubject: await this.terminalSubject(client, userId),
      enabled: false,
    };
  }

  async enable(
    client: TxClient,
    operatorId: string,
    userId: string,
    actor: Actor,
  ): Promise<LifecycleOutcome> {
    const { user: before, rows } = await this.judge(client, operatorId, userId, actor);
    if (before.status === 'ACTIVE') throw conflict('Personne déjà active.');
    try {
      await client.query('SELECT user_reactivate($1::uuid, $2::uuid)', [
        userId,
        actor.principal.userId,
      ]);
    } catch (error) {
      if (sqlstate(error) === 'CL001') throw forbidden();
      throw error;
    }
    const { rows: reloaded } = await client.query<AppUserRow>(
      'SELECT * FROM app_user WHERE id = $1',
      [userId],
    );
    const after = reloaded[0]!;
    // Rôles : ceux dont `revoked_at` est NULL (relus), jamais un rôle retiré (rien n'est ressuscité).
    const current = (await this.users.activeAssignments(client, [userId])).get(userId) ?? [];
    const dto = this.users.describe(actor.principal, operatorId, after, current);
    await this.audit.record(client, {
      ...actor.audit,
      operatorId,
      action: 'USER_ENABLED',
      objectType: 'app_user',
      objectId: userId,
      before: staffUserDto(before, rows),
      after: staffUserDto(after, current),
    });
    const follow = this.follow(after, current, true);
    // RISK-2 : la marque « à synchroniser » est posée DANS cette transaction, avant tout appel au serveur
    // d'identité (qui suit après la validation) : une panne ou un arrêt entre les deux ne perd donc pas la
    // réactivation. Le travailleur de rapprochement rejoue `setEnabled(true)` (idempotent), puis efface la marque.
    // Jamais pour une personne de la plateforme (aucun appel possible sur son compte, ADR-359).
    if (follow !== null && !follow.platformAdmin)
      await client.query('SELECT app_user_mark_kc_sync_pending($1::uuid)', [userId]);
    return {
      user: dto,
      follow,
      terminalSubject: await this.terminalSubject(client, userId),
      enabled: true,
    };
  }

  private async terminalSubject(client: TxClient, userId: string): Promise<string | null> {
    const { rows } = await client.query<{ subject: string | null }>(
      'SELECT staff_mirror_subject($1::uuid) AS subject',
      [userId],
    );
    return rows[0]?.subject ?? null;
  }

  /**
   * Après la validation : suit sur les serveurs d'identité (royaume `cashless`, puis royaume des terminaux s'il y a un
   * miroir), au mieux. Jamais d'erreur rendue à l'appelant ; le travailleur de rapprochement rattrape le miroir.
   */
  async followIdentity(
    outcome: LifecycleOutcome,
    accounts: IdentityAccounts,
    terminal: TerminalIdentity,
  ): Promise<void> {
    const { follow } = outcome;
    if (follow !== null) {
      try {
        await accounts.setEnabled(follow.subject, follow.enabled, {
          platformAdmin: follow.platformAdmin,
        });
      } catch {
        this.alert('cashless', follow.enabled);
      }
    }
    if (outcome.terminalSubject !== null) {
      try {
        await terminal.setEnabled(outcome.terminalSubject, outcome.enabled);
      } catch {
        this.alert('cashless-terminal', outcome.enabled);
      }
    }
  }

  /** Alerte sans secret : ni identifiant ni sujet. */
  private alert(realm: string, enabled: boolean): void {
    this.logger.warn(JSON.stringify({ alert: 'IDENTITY_FOLLOW_FAILED', realm, enabled }));
  }

  private follow(
    user: AppUserRow,
    rows: RoleAssignmentScopedRow[],
    enabled: boolean,
  ): LifecycleOutcome['follow'] {
    if (user.issuer !== this.config.oidc.issuer) return null;
    const platformAdmin =
      user.operator_id === null || rows.some((r) => scopedRole(r).role === 'PLATFORM_ADMIN');
    return { subject: user.subject, enabled, platformAdmin };
  }
}
