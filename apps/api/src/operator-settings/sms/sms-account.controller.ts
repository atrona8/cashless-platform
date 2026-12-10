// `getOperatorSmsAccount`, `setOperatorSmsAccount`, `setOperatorSmsAccountState`, `testOperatorSmsAccount` (mission 14m,
// WP06 ; PLT-09). `PLATFORM_ADMIN` seul, transaction de la plateforme (`plt:`). Le prestataire vient toujours du
// chemin. Les trois écritures exigent une réauthentification récente (garde, avant tout effet et avant l'intercepteur
// d'idempotence). Le corps de l'essai est ignoré : le destinataire est le téléphone de la personne connectée.
import { Body, Controller, Get, HttpCode, Param, Post, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { auditContext } from '../../audit/audit-context';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../idempotency/idempotent.decorator';
import { pickLanguage } from '../../http/language';
import { RequireRecentAuth } from '../../identity/recent-auth.guard';
import { Roles } from '../../identity/roles.decorator';
import { requestPrincipal } from '../../identity/principal';
import { PlatformAccess } from '../../organization/platform/platform-access';
import { requireUuid } from '../../organization/platform/platform.dto';
import { parseSmsAccount, parseSmsAccountState } from './sms-account.dto';
import { SmsAccountService } from './sms-account.service';

const PLATFORM = () => ({ type: 'PLATFORM' as const });

@Controller('operators/:operator_id/sms-account')
export class SmsAccountController {
  constructor(
    private readonly service: SmsAccountService,
    private readonly access: PlatformAccess,
  ) {}

  private actor(req: Request) {
    return { userId: requestPrincipal(req).userId, audit: auditContext(req) };
  }

  @Get()
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  get(@Req() req: Request, @Param('operator_id') operatorId: string) {
    requireUuid(operatorId);
    return this.access.platform(req)((client) => this.service.read(client, operatorId));
  }

  @Put()
  @HttpCode(200)
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  @RequireRecentAuth()
  @Idempotent({ scope: 'plt:', platform: true })
  put(
    @Req() req: Request,
    @Param('operator_id') operatorId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    requireUuid(operatorId);
    const input = parseSmsAccount(body, pickLanguage(req.header('Accept-Language')));
    return tx.run((client) => this.service.write(client, operatorId, input, this.actor(req)));
  }

  @Put('state')
  @HttpCode(200)
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  @RequireRecentAuth()
  @Idempotent({ scope: 'plt:', platform: true })
  putState(
    @Req() req: Request,
    @Param('operator_id') operatorId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    requireUuid(operatorId);
    const { active } = parseSmsAccountState(body, pickLanguage(req.header('Accept-Language')));
    return tx.run((client) => this.service.setState(client, operatorId, active, this.actor(req)));
  }

  @Post('test')
  @HttpCode(200)
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  @RequireRecentAuth()
  @Idempotent({ scope: 'plt:', platform: true })
  test(
    @Req() req: Request,
    @Param('operator_id') operatorId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    requireUuid(operatorId);
    return tx.run((client) => this.service.test(client, operatorId, this.actor(req)));
  }
}
