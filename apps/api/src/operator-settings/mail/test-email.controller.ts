// `sendOperatorTestEmail` (mission 14f, WP05) : `OPERATOR_ADMIN` seul ; le prestataire du chemin est contrôlé par
// IdentityTenantContext (un autre : 404). Aucun corps : le destinataire est la personne connectée. Réauthentification
// récente exigée PAR L'API (`@RequireRecentAuth()`, garde : avant l'intercepteur d'idempotence, aucune clé consommée,
// aucun envoi) ; idempotence `bo:` ; un 429 relâche la clé (rejouable).
import { Controller, HttpCode, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { RequireRecentAuth } from '../../identity/recent-auth.guard';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../idempotency/idempotent.decorator';
import { TenantAccess } from '../../organization/tenant/tenant-access';
import { TestEmailService } from './test-email.service';

@Controller('operators/:operator_id')
export class TestEmailController {
  constructor(
    private readonly access: TenantAccess,
    private readonly service: TestEmailService,
  ) {}

  @Post('email-settings/test')
  @HttpCode(200)
  @RequireRecentAuth()
  @Idempotent({ scope: 'bo:', nonFinal: ['RATE_LIMITED'] })
  send(@Req() req: Request, @IdempotentTransaction() tx: IdempotentTx) {
    const actor = this.access.actor(req, ['OPERATOR_ADMIN']);
    return tx.run((client) =>
      this.service.send(client, actor.operatorId, {
        userId: actor.principal.userId,
        audit: actor.audit,
      }),
    );
  }
}
