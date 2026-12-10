// GET /platform/admins et POST /platform/admins/{assignment_id}/revoke (mission 14k, WP03 ; contrat
// `listPlatformAdmins`, `revokePlatformAdmin` ; ADR-330). `PLATFORM_ADMIN` seul, transaction de plateforme. Le retrait
// exige une authentification récente (garde avant l'idempotence : rien d'écrit, aucune clé consommée) et une
// `Idempotency-Key` (portée `plt:`). Le refus sur soi et sur le dernier administrateur est fait en base, sous verrou.
import { Controller, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { auditContext } from '../../audit/audit-context';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../idempotency/idempotent.decorator';
import { PlatformAccess } from '../../organization/platform/platform-access';
import { requireUuid } from '../../organization/platform/platform.dto';
import { requestPrincipal } from '../principal';
import { RequireRecentAuth } from '../recent-auth.guard';
import { Roles } from '../roles.decorator';
import { PlatformAdminsService } from './platform-admins.service';

const PLATFORM = () => ({ type: 'PLATFORM' as const });

@Controller('platform/admins')
export class PlatformAdminsListController {
  constructor(
    private readonly admins: PlatformAdminsService,
    private readonly platform: PlatformAccess,
  ) {}

  @Get()
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  list(@Req() req: Request, @Query('cursor') cursor?: string, @Query('limit') limit?: string) {
    const read = this.platform.platform(req);
    return read((client) => this.admins.list(client, cursor, limit));
  }

  @Post(':assignment_id/revoke')
  @HttpCode(200)
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  @RequireRecentAuth()
  @Idempotent({ scope: 'plt:', platform: true })
  revoke(
    @Req() req: Request,
    @Param('assignment_id') assignmentId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    requireUuid(assignmentId);
    const actor = requestPrincipal(req).userId;
    return tx.run((client) => this.admins.revoke(client, actor, assignmentId, auditContext(req)));
  }
}
