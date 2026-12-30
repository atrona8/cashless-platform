// `GET /ledgers/{ledger_id}/other-payments/gaps` (`listOtherPaymentGaps`, ADR-351) :
// et `GET /ledgers/{ledger_id}/other-payment-losses` (`listOtherPaymentLosses`, ADR-477) :
// `OPERATOR_ADMIN` et `ORGANIZER_ADMIN` seulement (403 pour tout autre rôle) ; la portée du grand
// livre est jugée par le service (404).
import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { Role } from '../identity/principal';
import { isUuid, notFound } from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { OtherPaymentGapsService, parseGapList } from './other-payment-gaps.service';
import { OtherPaymentLossesService } from './other-payment-losses.service';

export const OTHER_PAYMENT_GAP_ROLES: readonly Role[] = ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN'];

@Controller('ledgers')
export class OtherPaymentGapsController {
  constructor(
    private readonly access: TenantAccess,
    private readonly gaps: OtherPaymentGapsService,
    private readonly losses: OtherPaymentLossesService,
  ) {}

  @Get(':ledger_id/other-payments/gaps')
  list(
    @Req() req: Request,
    @Param('ledger_id') ledgerId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, OTHER_PAYMENT_GAP_ROLES);
    if (!isUuid(ledgerId)) throw notFound();
    const request = parseGapList({ cursor, limit });
    return this.access.read(actor, (client) => this.gaps.list(client, actor, ledgerId, request));
  }

  @Get(':ledger_id/other-payment-losses')
  listLosses(
    @Req() req: Request,
    @Param('ledger_id') ledgerId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, OTHER_PAYMENT_GAP_ROLES);
    if (!isUuid(ledgerId)) throw notFound();
    const request = parseGapList({ cursor, limit });
    return this.access.read(actor, (client) => this.losses.list(client, actor, ledgerId, request));
  }
}
