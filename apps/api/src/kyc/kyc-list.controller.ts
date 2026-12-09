// `GET /kyc-verifications` (`listKycVerifications`, mission 14k, WP04 ; ADR-330) : `OPERATOR_ADMIN` et
// `ORGANIZER_ADMIN` seulement (403 pour tout autre rôle) ; la portée est jugée par `KycListService` (404 hors portée).
import { Controller, Get, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { Role } from '../identity/principal';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { KycListService, parseKycList } from './kyc-list.service';

export const KYC_LIST_ROLES: readonly Role[] = ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN'];

@Controller('kyc-verifications')
export class KycListController {
  constructor(
    private readonly access: TenantAccess,
    private readonly list: KycListService,
  ) {}

  @Get()
  read(
    @Req() req: Request,
    @Query('event_id') eventId?: string,
    @Query('status') status?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, KYC_LIST_ROLES);
    const request = parseKycList({ event_id: eventId, status, cursor, limit });
    return this.access.read(actor, (client) => this.list.list(client, actor, request));
  }
}
