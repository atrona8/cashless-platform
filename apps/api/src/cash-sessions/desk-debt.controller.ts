// `GET /ledgers/{ledger_id}/desk-debt` (`getDeskDebt`) et `POST /ledgers/{ledger_id}/desk-debt-writeoffs/
// approval-requests` (`requestDeskDebtWriteoff`), mission J, WP06 (ADR-313). La demande est à deux personnes
// (ADR-74) : `202`, rien d'écrit au grand livre ; une autre personne `PLATFORM_ADMIN` l'approuve par
// `approveApprovalRequest`. Modèle : `cash-deposit.controller.ts`.
import { Body, Controller, Get, HttpCode, Param, Post, Req, Res } from '@nestjs/common';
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
  DESK_DEBT_WRITEOFF_ROLES,
  DeskDebtWriteoffActions,
  parseWriteoffBody,
} from './desk-debt-writeoff-action';
import { DESK_DEBT_READERS, DeskDebtService } from './desk-debt.service';

@Controller('ledgers')
export class DeskDebtController {
  constructor(
    private readonly access: TenantAccess,
    private readonly debts: DeskDebtService,
    private readonly writeoffs: DeskDebtWriteoffActions,
  ) {}

  @Get(':ledger_id/desk-debt')
  read(@Req() req: Request, @Param('ledger_id') ledgerId: string) {
    const actor = this.access.actor(req, DESK_DEBT_READERS);
    const id = requireUuid(ledgerId);
    return this.access.read(actor, async (client) => {
      const ledger = await this.debts.ledger(client, id);
      await this.debts.assertReader(client, actor, ledger);
      return this.debts.state(client, ledger);
    });
  }

  @Post(':ledger_id/desk-debt-writeoffs/approval-requests')
  @HttpCode(202)
  @Idempotent({ scope: 'bo:', keyUuid: true })
  request(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('ledger_id') ledgerId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, DESK_DEBT_WRITEOFF_ROLES);
    const id = requireUuid(ledgerId);
    const input = parseWriteoffBody(body);
    return tx.run(async (client) =>
      respondAccepted(
        res,
        await this.writeoffs.request(
          client,
          actor.operatorId,
          { ledgerId: id, reason: input.reason },
          { principal: actor.principal, audit: actor.audit },
        ),
      ),
    );
  }
}

/**
 * `GET /operators/{operator_id}/ledgers/{ledger_id}/desk-debt` (`getOperatorDeskDebt`, ADR-350) : même lecture que
 * `getDeskDebt`, le prestataire de la transaction étant celui du chemin (une personne de la plateforme, sans
 * prestataire, y lit la dette de tout prestataire ; un rôle de prestataire, le sien seulement : `IdentityTenantContext`).
 */
@Controller('operators/:operator_id/ledgers')
export class OperatorDeskDebtController {
  constructor(
    private readonly access: TenantAccess,
    private readonly debts: DeskDebtService,
  ) {}

  @Get(':ledger_id/desk-debt')
  read(@Req() req: Request, @Param('ledger_id') ledgerId: string) {
    const actor = this.access.actor(req, DESK_DEBT_READERS);
    const id = requireUuid(ledgerId);
    return this.access.read(actor, async (client) => {
      const ledger = await this.debts.ledger(client, id);
      await this.debts.assertReader(client, actor, ledger);
      return this.debts.state(client, ledger);
    });
  }
}
