// `POST /ledgers/{ledger_id}/other-payments/{other_payment_id}/loss/approval-requests`
// (`requestOtherPaymentLoss`, ADR-351). Opération à deux personnes (ADR-74) : `202`, rien d'écrit
// au grand livre.
import { Body, Controller, HttpCode, Param, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { respondAccepted } from '../approval/approval.service';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import { requireUuid } from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import {
  OTHER_PAYMENT_LOSS_ROLES,
  OtherPaymentLossActions,
  parseLossBody,
} from './other-payment-loss-action';

@Controller('ledgers')
export class OtherPaymentLossController {
  constructor(
    private readonly access: TenantAccess,
    private readonly losses: OtherPaymentLossActions,
  ) {}

  @Post(':ledger_id/other-payments/:other_payment_id/loss/approval-requests')
  @HttpCode(202)
  @Idempotent({ scope: 'bo:', keyUuid: true })
  request(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('ledger_id') ledgerId: string,
    @Param('other_payment_id') otherPaymentId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, OTHER_PAYMENT_LOSS_ROLES);
    const ledger = requireUuid(ledgerId);
    const purchase = requireUuid(otherPaymentId);
    const input = parseLossBody(body);
    return tx.run(async (client) =>
      respondAccepted(
        res,
        await this.losses.request(client, actor, {
          ledgerId: ledger,
          otherPaymentId: purchase,
          ...input,
        }),
      ),
    );
  }
}
