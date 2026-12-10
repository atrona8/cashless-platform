// `GET /operators/{operator_id}/audit-events` (`listOperatorAuditEvents`, mission 14m WP09 ; COM-06, ADR-337) :
// lecture croisée par la plateforme du journal d'audit d'un prestataire. Réauthentification récente exigée (garde de
// méthode : avant tout effet), motif en en-tête `X-Audit-Reason` (jamais dans l'URL).
import { Controller, Get, Headers, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { RequireRecentAuth } from '../identity/recent-auth.guard';
import { parseAuditQuery } from './audit-read.dto';
import { OperatorAuditReadService } from './operator-audit-read.service';

@Controller('operators/:operator_id/audit-events')
export class OperatorAuditReadController {
  constructor(private readonly audit: OperatorAuditReadService) {}

  @Get()
  @RequireRecentAuth()
  list(
    @Req() req: Request,
    @Query() query: Record<string, unknown>,
    @Headers('x-audit-reason') reason: string | string[] | undefined,
  ) {
    return this.audit.list(req, parseAuditQuery(query), reason);
  }
}
