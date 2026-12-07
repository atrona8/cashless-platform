// `getOperatorEmailSettings` et `setOperatorEmailSettings` (mission 14f, WP04 ; interfaces.md §4). `OPERATOR_ADMIN`
// seul ; le prestataire du chemin est contrôlé par IdentityTenantContext (un autre : 404). Écriture idempotente
// (`bo:`), travail et audit dans IdempotentTx.run. La réauthentification récente (NFR-003) est exigée par le relais
// du back-office ET par l'API (WP05, décision du porteur du 07/12/2026) : `@RequireRecentAuth()` lit `auth_time` du
// jeton vérifié et refuse `401 REAUTH_REQUIRED` avant tout effet (garde, donc avant l'intercepteur d'idempotence).
import { Body, Controller, Get, HttpCode, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { pickLanguage } from '../http/language';
import { RequireRecentAuth } from '../identity/recent-auth.guard';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { parseEmailSettings } from './email-settings.dto';
import { EmailSettingsService } from './email-settings.service';

@Controller('operators/:operator_id')
export class EmailSettingsController {
  constructor(
    private readonly access: TenantAccess,
    private readonly settings: EmailSettingsService,
  ) {}

  @Get('email-settings')
  get(@Req() req: Request) {
    const actor = this.access.actor(req, ['OPERATOR_ADMIN']);
    return this.access.read(actor, (client) => this.settings.read(client, actor.operatorId));
  }

  @Put('email-settings')
  @HttpCode(200)
  @RequireRecentAuth()
  @Idempotent({ scope: 'bo:' })
  put(@Req() req: Request, @Body() body: unknown, @IdempotentTransaction() tx: IdempotentTx) {
    const actor = this.access.actor(req, ['OPERATOR_ADMIN']);
    const input = parseEmailSettings(body, pickLanguage(req.header('Accept-Language')));
    return tx.run((client) =>
      this.settings.write(client, actor.operatorId, input, {
        userId: actor.principal.userId,
        audit: actor.audit,
      }),
    );
  }
}
