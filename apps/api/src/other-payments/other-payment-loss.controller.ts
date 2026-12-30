// Les trois demandes à deux personnes des pertes « Autre » (ADR-351, ADR-477) : perte simple
// (`requestOtherPaymentLoss`), perte groupée (`requestOtherPaymentGroupLoss`), annulation
// (`requestOtherPaymentLossCancellation`). `202`, rien d'écrit au grand livre. Un refus est tracé à
// l'audit APRÈS l'annulation de sa transaction : code du refus et identifiants visés, jamais une
// donnée du payeur.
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
  OtherPaymentGroupLossActions,
  parseGroupLossBody,
} from './other-payment-group-loss-action';
import { OtherPaymentLossActions, parseLossBody } from './other-payment-loss-action';
import {
  OtherPaymentLossCancellationActions,
  parseCancellationBody,
} from './other-payment-loss-cancellation-action';
import { OTHER_PAYMENT_LOSS_ROLES } from './other-payment-loss-common';
import { OtherPaymentLossRefusals } from './other-payment-loss-refusals';

@Controller('ledgers')
export class OtherPaymentLossController {
  constructor(
    private readonly access: TenantAccess,
    private readonly losses: OtherPaymentLossActions,
    private readonly groups: OtherPaymentGroupLossActions,
    private readonly cancellations: OtherPaymentLossCancellationActions,
    private readonly refusals: OtherPaymentLossRefusals,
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
    // Minuscules : la clé du verrou de demande est ce texte.
    const purchase = requireUuid(otherPaymentId).toLowerCase();
    const input = parseLossBody(body);
    const target = { objectType: 'other_payment', objectId: purchase, ledgerId: ledger } as const;
    return this.refusals.traced(actor, target, () =>
      tx.run(async (client) =>
        respondAccepted(
          res,
          await this.losses.request(client, actor, {
            ledgerId: ledger,
            otherPaymentId: purchase,
            ...input,
          }),
        ),
      ),
    );
  }

  @Post(':ledger_id/other-payment-losses/approval-requests')
  @HttpCode(202)
  @Idempotent({ scope: 'bo:', keyUuid: true })
  requestGroup(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('ledger_id') ledgerId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, OTHER_PAYMENT_LOSS_ROLES);
    const ledger = requireUuid(ledgerId);
    const input = parseGroupLossBody(body);
    const target = {
      objectType: 'cash_session',
      objectId: input.cashSessionId,
      ledgerId: ledger,
    } as const;
    return this.refusals.traced(actor, target, () =>
      tx.run(async (client) =>
        respondAccepted(res, await this.groups.request(client, actor, ledger, input)),
      ),
    );
  }

  @Post(':ledger_id/other-payment-losses/:loss_transaction_id/cancellation/approval-requests')
  @HttpCode(202)
  @Idempotent({ scope: 'bo:', keyUuid: true })
  requestCancellation(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('ledger_id') ledgerId: string,
    @Param('loss_transaction_id') lossTransactionId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, OTHER_PAYMENT_LOSS_ROLES);
    const ledger = requireUuid(ledgerId);
    const loss = requireUuid(lossTransactionId).toLowerCase();
    const input = parseCancellationBody(body);
    const target = { objectType: 'journal_transaction', objectId: loss, ledgerId: ledger } as const;
    return this.refusals.traced(actor, target, () =>
      tx.run(async (client) =>
        respondAccepted(
          res,
          await this.cancellations.request(client, actor, {
            ledgerId: ledger,
            lossTransactionId: loss,
            ...input,
          }),
        ),
      ),
    );
  }
}
