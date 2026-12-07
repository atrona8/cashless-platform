// `getOperatorDashboard` : indicateurs approchés du prestataire. `OPERATOR_ADMIN` seul (un `PLATFORM_ADMIN` : 403) ;
// le prestataire du chemin est contrôlé par `IdentityTenantContext` (un autre prestataire : 404, jamais 403).
import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { OperatorDashboardService } from './operator-dashboard.service';

@Controller('operators/:operator_id')
export class OperatorDashboardController {
  constructor(
    private readonly access: TenantAccess,
    private readonly dashboard: OperatorDashboardService,
  ) {}

  @Get('dashboard')
  get(@Req() req: Request) {
    const actor = this.access.actor(req, ['OPERATOR_ADMIN']);
    return this.access.read(actor, (client) => this.dashboard.read(client, actor.operatorId));
  }
}
