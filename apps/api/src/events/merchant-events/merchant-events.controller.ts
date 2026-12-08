// `GET /merchants/{merchant_id}/events` (mission 14h, WP02 ; `listMerchantEvents`). Réservé au `MERCHANT_ADMIN` :
// ses événements, rien d'autre. Commerçant hors de sa portée : 404 neutre. Curseur mal formé : 422.
import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { Role } from '../../identity/principal';
import {
  enumField,
  pageOf,
  pageRequest,
  requireUuid,
  unprocessable,
  type PageRequest,
} from '../../organization/platform/platform.dto';
import { TenantAccess } from '../../organization/tenant/tenant-access';
import { merchantEventDto, MerchantEventsService } from './merchant-events.service';

const MERCHANT_ADMINS: readonly Role[] = ['MERCHANT_ADMIN'];
const EVENT_STATUSES = [
  'DRAFT',
  'LIVE',
  'CLOSING',
  'RECONCILING',
  'SETTLING',
  'REFUND_WINDOW',
  'CLOSED',
] as const;

/** `limit` hors bornes : 400 ; curseur mal formé : 422 (contrat de `listMerchantEvents`). */
function merchantEventsPage(cursor: string | undefined, limit: string | undefined): PageRequest {
  const base = pageRequest(undefined, limit);
  if (cursor === undefined || cursor === '') return base;
  try {
    return { ...base, offset: pageRequest(cursor, undefined).offset };
  } catch {
    throw unprocessable('cursor : curseur invalide.');
  }
}

@Controller()
export class MerchantEventsController {
  constructor(
    private readonly access: TenantAccess,
    private readonly events: MerchantEventsService,
  ) {}

  @Get('merchants/:merchant_id/events')
  list(
    @Req() req: Request,
    @Param('merchant_id') merchantId: string,
    @Query('status') status?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, MERCHANT_ADMINS);
    const merchant = requireUuid(merchantId);
    const filter =
      enumField({ status: status || undefined }, 'status', EVENT_STATUSES, 'optional') ?? null;
    const page = merchantEventsPage(cursor, limit);
    return this.access.read(actor, async (client) =>
      pageOf(await this.events.list(client, actor, merchant, filter, page), page, merchantEventDto),
    );
  }
}
