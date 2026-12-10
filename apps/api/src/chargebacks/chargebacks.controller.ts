// Route de demande des contestations (mission 6, lot WP13 ; contrat WP01) : `requestWalletUnblock`
// (`POST /wallets/{wallet_id}/unblock/approval-requests`). `requestLateChargeback` est retirée (mission B, ADR-302).
// Opération à deux personnes `OPERATOR_ADMIN` (ADR-74, ADR-334 ; réauthentification récente exigée par la garde, avant
// l'idempotence : aucune demande créée sans elle) : `202` avec la
// demande, RIEN d'écrit au grand livre ni sur le portefeuille ; une autre personne l'approuve par les routes générales
// `approval-requests`. Corps vide ; l'événement et le prestataire sont lus en base. Modèle : `reversals.controller.ts`.
import { Body, Controller, HttpCode, Param, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { RequireRecentAuth } from '../identity/recent-auth.guard';
import { respondAccepted } from '../approval/approval.service';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { parseEmptyBody } from './chargebacks.dto';
import { WALLET_UNBLOCK_ROLE, WalletUnblockActions } from './wallet-unblock-action';

@Controller()
export class ChargebacksController {
  constructor(
    private readonly access: TenantAccess,
    private readonly unblocks: WalletUnblockActions,
  ) {}

  @Post('wallets/:wallet_id/unblock/approval-requests')
  @HttpCode(202)
  @RequireRecentAuth()
  @Idempotent({ scope: 'bo:', keyUuid: true })
  requestWalletUnblock(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('wallet_id') walletId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, [WALLET_UNBLOCK_ROLE]);
    parseEmptyBody(body);
    return tx.run(async (client) =>
      respondAccepted(
        res,
        await this.unblocks.request(
          client,
          actor.operatorId,
          { walletId },
          { principal: actor.principal, audit: actor.audit },
        ),
      ),
    );
  }
}
