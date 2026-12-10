// `GET /operators/{operator_id}/blocked-wallets` (`listBlockedAppWallets`, mission 14m, WP04 ; OPE-14, ADR-334) :
// `OPERATOR_ADMIN` seulement (403 pour tout autre rôle) ; le prestataire du chemin est jugé par le contexte du locataire
// (autre prestataire : 404 neutre). Lecture seule ; le déblocage passe par `requestWalletUnblock`.
import { Controller, Get, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { Role } from '../identity/principal';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { BlockedWalletsService, parseBlockedWallets } from './blocked-wallets.service';

export const BLOCKED_WALLETS_ROLES: readonly Role[] = ['OPERATOR_ADMIN'];

@Controller('operators/:operator_id/blocked-wallets')
export class BlockedWalletsController {
  constructor(
    private readonly access: TenantAccess,
    private readonly wallets: BlockedWalletsService,
  ) {}

  @Get()
  read(
    @Req() req: Request,
    @Query('event_id') eventId?: string,
    @Query('cause') cause?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, BLOCKED_WALLETS_ROLES);
    const request = parseBlockedWallets({ event_id: eventId, cause, cursor, limit });
    return this.access.read(actor, (client) => this.wallets.list(client, actor, request));
  }
}
