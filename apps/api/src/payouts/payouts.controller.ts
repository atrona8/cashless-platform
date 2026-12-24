// Résultat et cycle de vie d'un versement. `confirmPayout` (mission 9b, lot WP08) : résultat d'un
// versement payé hors système ; en `LEGACY`, sans règle de deux personnes (FR-012) et au rôle de la
// nature du bénéficiaire. Modèle `PLATFORM` (ADR-397, ADR-413, ADR-418) : la plateforme seule
// valide, bloque, saisit le résultat, et une AUTRE personne le valide ou le refuse.
import { Body, Controller, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import { TenantAccess, type TenantActor } from '../organization/tenant/tenant-access';
import { PAYOUT_ROLES } from './payout-action';
import { PayoutConfirmGuard, PlatformPayoutGuard } from './payout-target';
import {
  parseBlockBody,
  parseConfirmBody,
  parseResultRejectionBody,
  parseResultValidationBody,
} from './payouts.dto';
import { PayoutsService } from './payouts.service';

@Controller('payouts')
export class PayoutsController {
  constructor(
    private readonly access: TenantAccess,
    private readonly payouts: PayoutsService,
  ) {}

  @Post(':payout_id/confirm')
  @HttpCode(200)
  @UseGuards(PayoutConfirmGuard)
  @Idempotent({ scope: 'bo:' })
  confirm(
    @Req() req: Request,
    @Param('payout_id') id: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, ['PLATFORM_ADMIN', ...PAYOUT_ROLES]);
    const input = parseConfirmBody(body);
    return tx.run((client) => this.payouts.confirm(client, actor, id, input));
  }

  @Post(':payout_id/validation')
  @HttpCode(200)
  @UseGuards(PlatformPayoutGuard)
  @Idempotent({ scope: 'bo:' })
  validate(
    @Req() req: Request,
    @Param('payout_id') id: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.platformActor(req);
    return tx.run((client) => this.payouts.validate(client, actor, id));
  }

  @Post(':payout_id/block')
  @HttpCode(200)
  @UseGuards(PlatformPayoutGuard)
  @Idempotent({ scope: 'bo:' })
  block(
    @Req() req: Request,
    @Param('payout_id') id: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.platformActor(req);
    const { reason } = parseBlockBody(body);
    return tx.run((client) => this.payouts.block(client, actor, id, reason));
  }

  @Post(':payout_id/unblock')
  @HttpCode(200)
  @UseGuards(PlatformPayoutGuard)
  @Idempotent({ scope: 'bo:' })
  unblock(
    @Req() req: Request,
    @Param('payout_id') id: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.platformActor(req);
    return tx.run((client) => this.payouts.unblock(client, actor, id));
  }

  @Post(':payout_id/result-validation')
  @HttpCode(200)
  @UseGuards(PlatformPayoutGuard)
  @Idempotent({ scope: 'bo:' })
  validateResult(
    @Req() req: Request,
    @Param('payout_id') id: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.platformActor(req);
    const { entryNo } = parseResultValidationBody(body);
    return tx.run((client) => this.payouts.validateResult(client, actor, id, entryNo));
  }

  @Post(':payout_id/result/reject')
  @HttpCode(200)
  @UseGuards(PlatformPayoutGuard)
  @Idempotent({ scope: 'bo:' })
  rejectResult(
    @Req() req: Request,
    @Param('payout_id') id: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.platformActor(req);
    const input = parseResultRejectionBody(body);
    return tx.run((client) => this.payouts.rejectResult(client, actor, id, input));
  }

  private platformActor(req: Request): TenantActor {
    return this.access.actor(req, ['PLATFORM_ADMIN']);
  }
}
