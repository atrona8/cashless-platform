// `GET /merchants/{merchant_id}/payouts` (`listMerchantPayouts`) et `GET /merchants/{merchant_id}/admins`
// (`listMerchantAdmins`) : mission 14m, WP08. Réservé au `MERCHANT_ADMIN` du commerçant ; hors portée : 404 neutre.
// `limit` hors bornes : 400 ; curseur mal formé : 422 (contrat).
import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { Role } from '../identity/principal';
import {
  pageOf,
  pageRequest,
  requireUuid,
  unprocessable,
  type PageRequest,
} from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { merchantAdminDto, merchantPayoutDto, MerchantsService } from './merchants.service';

const MERCHANT_ADMINS: readonly Role[] = ['MERCHANT_ADMIN'];

function page(cursor: string | undefined, limit: string | undefined): PageRequest {
  const base = pageRequest(undefined, limit);
  if (cursor === undefined || cursor === '') return base;
  try {
    return { ...base, offset: pageRequest(cursor, undefined).offset };
  } catch {
    throw unprocessable('cursor : curseur invalide.');
  }
}

@Controller()
export class MerchantsController {
  constructor(
    private readonly access: TenantAccess,
    private readonly merchants: MerchantsService,
  ) {}

  @Get('merchants/:merchant_id/payouts')
  payouts(
    @Req() req: Request,
    @Param('merchant_id') merchantId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, MERCHANT_ADMINS);
    const merchant = requireUuid(merchantId);
    const request = page(cursor, limit);
    return this.access.read(actor, async (client) =>
      pageOf(
        await this.merchants.payouts(client, actor, merchant, request),
        request,
        merchantPayoutDto,
      ),
    );
  }

  @Get('merchants/:merchant_id/admins')
  admins(
    @Req() req: Request,
    @Param('merchant_id') merchantId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, MERCHANT_ADMINS);
    const merchant = requireUuid(merchantId);
    const request = page(cursor, limit);
    return this.access.read(actor, async (client) =>
      pageOf(
        await this.merchants.admins(client, actor, merchant, request),
        request,
        merchantAdminDto,
      ),
    );
  }
}
