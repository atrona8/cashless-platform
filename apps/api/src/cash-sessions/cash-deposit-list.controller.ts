// `GET /ledgers/{ledger_id}/cash-deposits` (`listCashDeposits`, mission 14k, WP04 ; ADR-330) : `OPERATOR_ADMIN` et
// `ORGANIZER_ADMIN` seulement (403 pour tout autre rôle) ; la portée du grand livre est jugée par le service (404).
import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { Role } from '../identity/principal';
import { notFound, isUuid } from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { CashDepositListService, parseCashDepositList } from './cash-deposit-list.service';

export const CASH_DEPOSIT_LIST_ROLES: readonly Role[] = ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN'];

@Controller('ledgers')
export class CashDepositListController {
  constructor(
    private readonly access: TenantAccess,
    private readonly deposits: CashDepositListService,
  ) {}

  @Get(':ledger_id/cash-deposits')
  list(
    @Req() req: Request,
    @Param('ledger_id') ledgerId: string,
    @Query('status') status?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, CASH_DEPOSIT_LIST_ROLES);
    if (!isUuid(ledgerId)) throw notFound();
    const request = parseCashDepositList({ status, cursor, limit });
    return this.access.read(actor, (client) =>
      this.deposits.list(client, actor, ledgerId, request),
    );
  }
}
