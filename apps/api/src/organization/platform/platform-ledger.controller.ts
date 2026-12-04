// Routes /platform/cash-position et /platform/issuance-coverage (mission J, WP08 ; contrat, tag
// Configuration) :
// lectures seules, réservées à PLATFORM_ADMIN. Les grands livres sont lus par prestataire (voir le
// service).
import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Roles } from '../../identity/roles.decorator';
import { PlatformLedgerService } from './platform-ledger.service';

const PLATFORM = () => ({ type: 'PLATFORM' as const });

@Controller('platform')
export class PlatformLedgerController {
  constructor(private readonly ledgers: PlatformLedgerService) {}

  @Get('cash-position')
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  cashPosition(@Req() req: Request) {
    return this.ledgers.cashPosition(req);
  }

  @Get('issuance-coverage')
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  issuanceCoverage(@Req() req: Request) {
    return this.ledgers.issuanceCoverage(req);
  }
}
