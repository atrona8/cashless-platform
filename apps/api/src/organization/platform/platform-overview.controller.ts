// `GET /platform/overview` (`getPlatformOverview`, mission 14m, WP08) : lecture seule, `PLATFORM_ADMIN` seul.
import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Roles } from '../../identity/roles.decorator';
import { PlatformOverviewService } from './platform-overview.service';

const PLATFORM = () => ({ type: 'PLATFORM' as const });

@Controller('platform')
export class PlatformOverviewController {
  constructor(private readonly overview: PlatformOverviewService) {}

  @Get('overview')
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  read(@Req() req: Request) {
    return this.overview.overview(req);
  }
}
