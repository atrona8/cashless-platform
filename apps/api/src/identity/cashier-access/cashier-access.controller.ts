// `POST /operators/{operator_id}/users/{user_id}/cashier-access` (`resendCashierAccess`, mission 14m WP09 ; ORG-12,
// ADR-339). ORGANIZER_ADMIN seul. Réauthentification récente (garde de méthode, avant tout effet). Route idempotente
// et `transient` : le code part une seule fois, un rejeu de la clé reçoit 409 sans le code.
import { Controller, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../idempotency/idempotent.decorator';
import { invalid, isUuid } from '../../organization/platform/platform.dto';
import { TenantAccess } from '../../organization/tenant/tenant-access';
import { RequireRecentAuth } from '../recent-auth.guard';
import { CashierAccessService } from './cashier-access.service';

@Controller('operators/:operator_id/users/:user_id/cashier-access')
export class CashierAccessController {
  constructor(
    private readonly access: TenantAccess,
    private readonly cashiers: CashierAccessService,
  ) {}

  @Post()
  @RequireRecentAuth()
  @Idempotent({ scope: 'bo:', transient: true })
  issue(
    @Req() req: Request,
    @Param('user_id') userId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, ['ORGANIZER_ADMIN']);
    if (!isUuid(userId)) throw invalid('user_id : identifiant attendu.');
    return tx.run((client) => this.cashiers.issue(client, actor, userId));
  }
}
