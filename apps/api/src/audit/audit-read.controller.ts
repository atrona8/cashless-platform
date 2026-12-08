// `GET /audit-events` (`listAuditEvents`, mission 14h WP04). Rôles : `PLATFORM_ADMIN` (lignes de la plateforme) et
// `OPERATOR_ADMIN` (lignes de son prestataire) ; le rôle est contrôlé par `PlatformAccess.reader`.
import { Controller, Get, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { parseAuditQuery } from './audit-read.dto';
import { AuditReadService } from './audit-read.service';

@Controller('audit-events')
export class AuditReadController {
  constructor(private readonly audit: AuditReadService) {}

  @Get()
  list(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.audit.list(req, parseAuditQuery(query));
  }
}
