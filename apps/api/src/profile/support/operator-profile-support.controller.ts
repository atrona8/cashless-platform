// Lecture du profil par `PLATFORM_ADMIN`, qui désigne le prestataire dans le chemin (contrat
// `getOperatorCustomerUserProfile`, `…Photo`, `getOperatorStaffUserProfile`, `…Photo`). Le service
// est celui de `OPERATOR_ADMIN` : le prestataire lu et audité est `actor.operatorId`, issu du
// chemin par `IdentityTenantContext`.
import { Controller, Get, Header, Param, Req } from '@nestjs/common';
import type { Request } from 'express';
import { requireUuid } from '../../organization/platform/platform.dto';
import { TenantAccess } from '../../organization/tenant/tenant-access';
import { ProfileSupportService } from './profile-support.service';

@Controller('operators/:operator_id')
export class OperatorProfileSupportController {
  constructor(
    private readonly access: TenantAccess,
    private readonly support: ProfileSupportService,
  ) {}

  @Get('customers/:customer_id/profile')
  @Header('Cache-Control', 'no-store')
  customer(@Req() req: Request, @Param('customer_id') customerId: string) {
    const actor = this.access.actor(req, ['PLATFORM_ADMIN']);
    const id = requireUuid(customerId);
    return this.access.read(actor, (client) => this.support.customerProfile(client, actor, id));
  }

  @Get('customers/:customer_id/profile/photo')
  @Header('Cache-Control', 'no-store')
  customerPhoto(@Req() req: Request, @Param('customer_id') customerId: string) {
    const actor = this.access.actor(req, ['PLATFORM_ADMIN']);
    const id = requireUuid(customerId);
    return this.access.read(actor, (client) => this.support.customerPhoto(client, actor, id));
  }

  @Get('users/:user_id/profile')
  @Header('Cache-Control', 'no-store')
  staff(@Req() req: Request, @Param('user_id') userId: string) {
    const actor = this.access.actor(req, ['PLATFORM_ADMIN']);
    const id = requireUuid(userId);
    return this.access.read(actor, (client) => this.support.staffProfile(client, actor, id));
  }

  @Get('users/:user_id/profile/photo')
  @Header('Cache-Control', 'no-store')
  staffPhoto(@Req() req: Request, @Param('user_id') userId: string) {
    const actor = this.access.actor(req, ['PLATFORM_ADMIN']);
    const id = requireUuid(userId);
    return this.access.read(actor, (client) => this.support.staffPhoto(client, actor, id));
  }
}
