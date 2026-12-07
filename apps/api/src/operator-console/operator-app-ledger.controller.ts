// `getOperatorAppLedger` : grand livre partiel de l'application cliente. Mêmes gardes que le tableau de bord.
import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { OperatorAppLedgerService } from './operator-app-ledger.service';

@Controller('operators/:operator_id')
export class OperatorAppLedgerController {
  constructor(
    private readonly access: TenantAccess,
    private readonly ledger: OperatorAppLedgerService,
  ) {}

  @Get('app-ledger')
  get(@Req() req: Request) {
    const actor = this.access.actor(req, ['OPERATOR_ADMIN']);
    return this.access.read(actor, (client) => this.ledger.read(client, actor.operatorId));
  }
}
