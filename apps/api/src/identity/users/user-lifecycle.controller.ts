// Routes « désactiver » et « réactiver » une personne (mission E, WP05). Réauthentification récente (FR-017) avant
// l'idempotence ; la base décide (transaction métier), le serveur d'identité suit après la validation, au mieux.
import { Controller, HttpCode, Inject, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { auditContext } from '../../audit/audit-context';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../idempotency/idempotent.decorator';
import { TENANT_CONTEXT, type TenantContextProvider } from '../../tenancy/tenant-context';
import { requestPrincipal } from '../principal';
import { RequireRecentAuth } from '../recent-auth.guard';
import type { RolesRequest } from '../roles.guard';
import { IDENTITY_ACCOUNTS, type IdentityAccounts } from '../staff-accounts/identity-accounts';
import { TERMINAL_IDENTITY, type TerminalIdentity } from '../staff-accounts/terminal-identity';
import { staffAdminRole } from './role-rules';
import { UserLifecycleService, type LifecycleOutcome } from './user-lifecycle.service';

@Controller('operators/:operator_id')
export class UserLifecycleController {
  constructor(
    private readonly lifecycle: UserLifecycleService,
    @Inject(TENANT_CONTEXT) private readonly tenant: TenantContextProvider,
    @Inject(IDENTITY_ACCOUNTS) private readonly accounts: IdentityAccounts,
    @Inject(TERMINAL_IDENTITY) private readonly terminal: TerminalIdentity,
  ) {}

  @Post('users/:user_id/disable')
  @RequireRecentAuth()
  @HttpCode(200)
  @Idempotent({ scope: 'bo:' })
  disable(
    @Req() req: Request,
    @Param('user_id') userId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    return this.run(req, tx, (client, operatorId, actor) =>
      this.lifecycle.disable(client, operatorId, userId, actor),
    );
  }

  @Post('users/:user_id/enable')
  @RequireRecentAuth()
  @HttpCode(200)
  @Idempotent({ scope: 'bo:' })
  enable(
    @Req() req: Request,
    @Param('user_id') userId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    return this.run(req, tx, (client, operatorId, actor) =>
      this.lifecycle.enable(client, operatorId, userId, actor),
    );
  }

  /** Transaction métier d'abord (COMMIT), serveur d'identité ensuite : jamais l'inverse. */
  private async run(
    req: Request,
    tx: IdempotentTx,
    work: (
      client: Parameters<Parameters<IdempotentTx['run']>[0]>[0],
      operatorId: string,
      actor: Parameters<UserLifecycleService['disable']>[3],
    ) => Promise<LifecycleOutcome>,
  ) {
    const operatorId = this.tenant.current(req).operatorId;
    const principal = requestPrincipal(req);
    const role = staffAdminRole(principal, ['PLATFORM_ADMIN', 'OPERATOR_ADMIN', 'ORGANIZER_ADMIN']);
    (req as RolesRequest).exercisedRole = role;
    const actor = { principal, role, audit: auditContext(req) };
    const done: { outcome?: LifecycleOutcome } = {};
    // La réponse enregistrée (et rejouée) est la personne seule : le sujet du compte n'y entre pas.
    const user = await tx.run(async (client) => {
      done.outcome = await work(client, operatorId, actor);
      return done.outcome.user;
    });
    if (done.outcome)
      await this.lifecycle.followIdentity(done.outcome, this.accounts, this.terminal);
    return user;
  }
}
