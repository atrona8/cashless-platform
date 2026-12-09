// `GET /platform/identity-settings` (`getPlatformIdentitySettings`, mission 14h WP04) : lecture seule, réservée à
// `PLATFORM_ADMIN`.
import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Roles } from '../../identity/roles.decorator';
import { IdentitySettingsService } from './identity-settings.service';

const PLATFORM = () => ({ type: 'PLATFORM' as const });

@Controller('platform')
export class IdentitySettingsController {
  constructor(private readonly settings: IdentitySettingsService) {}

  @Get('identity-settings')
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  read(@Req() req: Request) {
    return this.settings.read(req);
  }
}
