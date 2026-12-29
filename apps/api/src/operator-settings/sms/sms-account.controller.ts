// `getOperatorSmsAccount`, `setOperatorSmsAccount`, `setOperatorSmsAccountState`, `testOperatorSmsAccount` (mission 14m,
// WP06 ; PLT-09 ; mission AL, WP13 ; ADR-434). `PLATFORM_ADMIN` (transaction de la plateforme, clé `plt:`) ou
// `OPERATOR_ADMIN` sur SON prestataire (transaction cloisonnée, clé `bo:` ; `404` pour un autre ; `403` tant que la
// plateforme n'autorise pas). Les trois écritures exigent une réauthentification récente (garde, avant tout effet et
// avant l'intercepteur d'idempotence). Le corps de l'essai est ignoré : le destinataire est la personne connectée.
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
import { isPlatformPerson } from '../../idempotency/platform-person';
import { PlatformAccess } from '../../organization/platform/platform-access';
import { requireUuid } from '../../organization/platform/platform.dto';
import { parseSmsAccount, parseSmsAccountState } from './sms-account.dto';
import { SmsAccountService, type Actor } from './sms-account.service';

const ROLES = ['PLATFORM_ADMIN', 'OPERATOR_ADMIN'] as ['PLATFORM_ADMIN', 'OPERATOR_ADMIN'];
/** Portée jugée : la plateforme pour sa personne ; sinon le prestataire du chemin (`404` si ce n'est pas le sien). */
const scopeOf = (req: Request) =>
  isPlatformPerson(req)
    ? { type: 'PLATFORM' as const }
    : { type: 'OPERATOR' as const, id: String(req.params.operator_id) };
const channelOf = (req: Request) => (isPlatformPerson(req) ? 'PLATFORM' : 'OPERATOR');
const WRITE = {
  scope: (req: Request) => (isPlatformPerson(req) ? 'plt:' : 'bo:'),
  platform: 'principal' as const,
};

@Controller('operators/:operator_id/sms-account')
export class SmsAccountController {
  constructor(
    private readonly service: SmsAccountService,
    private readonly access: PlatformAccess,
  ) {}

  private actor(req: Request): Actor {
    return {
      userId: requestPrincipal(req).userId,
      audit: auditContext(req),
      channel: channelOf(req),
    };
  }

  @Get()
  @Roles(ROLES, scopeOf)
  get(@Req() req: Request, @Param('operator_id') operatorId: string) {
    requireUuid(operatorId);
    return this.access.reader(req, ['OPERATOR_ADMIN'])((client) =>
      this.service.read(client, operatorId, channelOf(req)),
    );
  }

  @Put()
  @HttpCode(200)
  @Roles(ROLES, scopeOf)
  @RequireRecentAuth()
  @Idempotent(WRITE)
  put(
    @Req() req: Request,
    @Param('operator_id') operatorId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    requireUuid(operatorId);
    const language = pickLanguage(req.header('Accept-Language'));
    const input = parseSmsAccount(body, language);
    return tx.run((client) =>
      this.service.write(client, operatorId, input, this.actor(req), language),
    );
  }

  @Put('state')
  @HttpCode(200)
  @Roles(ROLES, scopeOf)
  @RequireRecentAuth()
  @Idempotent(WRITE)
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
  @Roles(ROLES, scopeOf)
  @RequireRecentAuth()
  @Idempotent(WRITE)
  test(
    @Req() req: Request,
    @Param('operator_id') operatorId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    requireUuid(operatorId);
    return tx.run((client) => this.service.test(client, operatorId, this.actor(req)));
  }
}
