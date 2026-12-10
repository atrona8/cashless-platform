// Routes du personnel des demandes d'annulation hors délai (mission 14m, WP03 ; SUP-08, ADR-333) :
// `listEventSaleReversalRequests` (SUPERVISOR de l'événement, ORGANIZER_ADMIN, OPERATOR_ADMIN), `validateSaleReversalRequest`
// (SUPERVISOR de portée EVENT seul, réauthentification récente : `401 REAUTH_REQUIRED` avant tout effet, OP-N277) et
// `refuseSaleReversalRequest` (SUPERVISOR de portée EVENT seul). Hors périmètre : 404 neutre.
import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { RequireRecentAuth } from '../identity/recent-auth.guard';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import type { Role } from '../identity/principal';
import { pageRequest, requireUuid } from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { parseSaleReversalRefusal, parseSaleReversalStatus } from './sale-reversal-requests.dto';
import { SaleReversalRequestsService } from './sale-reversal-requests.service';

const READERS: readonly Role[] = ['SUPERVISOR', 'ORGANIZER_ADMIN', 'OPERATOR_ADMIN'];
const WRITERS: readonly Role[] = ['SUPERVISOR'];

@Controller()
export class SaleReversalRequestsController {
  constructor(
    private readonly access: TenantAccess,
    private readonly requests: SaleReversalRequestsService,
  ) {}

  @Get('events/:event_id/sale-reversal-requests')
  list(
    @Req() req: Request,
    @Param('event_id') eventId: string,
    @Query('status') status?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, READERS);
    const event = requireUuid(eventId);
    const filter = parseSaleReversalStatus(status);
    const page = pageRequest(cursor, limit);
    return this.access.read(actor, (client) =>
      this.requests.list(client, actor, event, filter, page),
    );
  }

  @Post('sale-reversal-requests/:request_id/validate')
  @HttpCode(200)
  @RequireRecentAuth()
  @Idempotent({ scope: 'bo:' })
  validate(
    @Req() req: Request,
    @Param('request_id') requestId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, WRITERS);
    const id = requireUuid(requestId);
    return this.requests.validate(actor, id, tx);
  }

  @Post('sale-reversal-requests/:request_id/refuse')
  @HttpCode(200)
  @Idempotent({ scope: 'bo:' })
  refuse(
    @Req() req: Request,
    @Param('request_id') requestId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, WRITERS);
    const id = requireUuid(requestId);
    const refusal = parseSaleReversalRefusal(body);
    return tx.run((client) => this.requests.refuse(client, actor, id, refusal));
  }
}
