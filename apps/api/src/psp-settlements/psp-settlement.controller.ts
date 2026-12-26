// `requestPspSettlement` et `listPspSettlements` (mission MU, WP10 ; ADR-429) : `PLATFORM_ADMIN`
// seul. La demande répond `202` et n'écrit rien ; un autre administrateur l'approuve par
// `approveApprovalRequest`.
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { respondAccepted } from '../approval/approval.service';
import { parseCashDepositList } from '../cash-sessions/cash-deposit-list.service';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import { objectBody, requireUuid, unprocessable } from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import {
  PSP_SETTLEMENT_ROLES,
  PspSettlementActions,
  validateSettlementInput,
  type PspSettlementInput,
} from './psp-settlement-action';
import { PspSettlementListService } from './psp-settlement-list.service';
import { PspSettlementReadGuard, PspSettlementWriteGuard } from './psp-settlement-target';

const BODY_FIELDS = ['channel', 'amount', 'bank_reference'];

@Controller('ledgers')
export class PspSettlementController {
  constructor(
    private readonly access: TenantAccess,
    private readonly settlements: PspSettlementActions,
    private readonly lists: PspSettlementListService,
  ) {}

  @Get(':ledger_id/psp-settlements')
  @UseGuards(PspSettlementReadGuard)
  list(
    @Req() req: Request,
    @Param('ledger_id') ledgerId: string,
    @Query('status') status?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, PSP_SETTLEMENT_ROLES);
    const id = requireUuid(ledgerId);
    const request = parseCashDepositList({ status, cursor, limit });
    return this.access.read(actor, (client) =>
      this.lists.list(client, actor.operatorId, id, request),
    );
  }

  @Post(':ledger_id/psp-settlements/approval-requests')
  @HttpCode(202)
  @UseGuards(PspSettlementWriteGuard)
  @Idempotent({ scope: 'plt:', keyUuid: true })
  request(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('ledger_id') ledgerId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, PSP_SETTLEMENT_ROLES);
    const id = requireUuid(ledgerId);
    const input = parseBody(body);
    return tx.run(async (client) =>
      respondAccepted(
        res,
        await this.settlements.request(client, actor.operatorId, id, input, {
          principal: actor.principal,
          audit: actor.audit,
        }),
      ),
    );
  }
}

function parseBody(raw: unknown): PspSettlementInput {
  let body: Record<string, unknown>;
  try {
    body = objectBody(raw);
  } catch {
    throw unprocessable('Corps JSON (objet) attendu.');
  }
  const foreign = Object.keys(body).filter((key) => !BODY_FIELDS.includes(key));
  if (foreign.length > 0) throw unprocessable(`Champ inconnu : ${foreign.join(', ')}.`);
  return validateSettlementInput(body);
}
