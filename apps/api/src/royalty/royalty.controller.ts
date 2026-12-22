// Routes de la redevance (mission 14i, WP04 ; contrat `listRoyaltyLines`, `getRoyaltyLine`, `validateRoyaltyLine`,
// `blockRoyaltyLine`, `unblockRoyaltyLine`, `confirmRoyaltyPayment`, `contestRoyaltyLine`, `getRoyaltyContestDelay`,
// `setRoyaltyContestDelay`). Lectures : `PLATFORM_ADMIN` (toutes les lignes) et `OPERATOR_ADMIN` (les siennes, par la
// RLS). Valider, bloquer, débloquer, fixer le délai : `PLATFORM_ADMIN` seul, transaction de la plateforme. Confirmer
// le paiement et contester : `OPERATOR_ADMIN` seul (garde de rôle avant l'idempotence : un autre rôle reçoit 403
// même sans clé). Toute écriture exige une authentification récente (NFR-003) :
// la garde passe avant l'idempotence et avant le contrôleur (rien d'écrit, aucune clé consommée).
import { Body, Controller, Get, HttpCode, Param, Post, Put, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { auditContext } from '../audit/audit-context';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import { RequireRecentAuth } from '../identity/recent-auth.guard';
import { requestPrincipal } from '../identity/principal';
import { Roles } from '../identity/roles.decorator';
import { PlatformAccess } from '../organization/platform/platform-access';
import { pageOf, requireUuid, unprocessable } from '../organization/platform/platform.dto';
import { isPlatformPerson } from '../idempotency/platform-person';
import { TenantAccess } from '../organization/tenant/tenant-access';
import {
  parseDelay,
  parseListFilter,
  parsePayment,
  parseReason,
  parseValidate,
  royaltyDto,
  royaltyPage,
} from './royalty.dto';
import { RoyaltyService } from './royalty.service';

const PLATFORM = () => ({ type: 'PLATFORM' as const });
const READERS = ['OPERATOR_ADMIN'] as const;

@Controller('royalty-lines')
export class RoyaltyController {
  constructor(
    private readonly royalty: RoyaltyService,
    private readonly platform: PlatformAccess,
    private readonly tenant: TenantAccess,
  ) {}

  @Get()
  async list(
    @Req() req: Request,
    @Query('status') status?: string,
    @Query('operator_id') operatorId?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const read = this.platform.reader(req, READERS);
    const filter = parseListFilter(status, operatorId);
    // Le prestataire ne désigne jamais un prestataire : le filtre est réservé à la plateforme (contrat).
    if (filter.operatorId && !isPlatformPerson(req))
      throw unprocessable('operator_id : réservé à la plateforme.');
    const page = royaltyPage(cursor, limit);
    const rows = await read((client) =>
      this.royalty.list(client, filter, page.offset, page.limit + 1),
    );
    return pageOf(rows, page, royaltyDto);
  }

  @Get(':line_id')
  get(@Req() req: Request, @Param('line_id') lineId: string) {
    const read = this.platform.reader(req, READERS);
    requireUuid(lineId);
    return read((client) => this.royalty.get(client, lineId));
  }

  // ------------------------------------------------------------------ Actions de la plateforme

  @Post(':line_id/validate')
  @HttpCode(200)
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  @RequireRecentAuth()
  @Idempotent({ scope: 'plt:', platform: true })
  validate(
    @Req() req: Request,
    @Param('line_id') lineId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    requireUuid(lineId);
    const input = parseValidate(body);
    const actor = requestPrincipal(req).userId;
    return tx.run((client) =>
      this.royalty.transition(
        client,
        lineId,
        'VALIDATE',
        { actorId: actor, text: input.note },
        auditContext(req),
        null,
      ),
    );
  }

  @Post(':line_id/block')
  @HttpCode(200)
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  @RequireRecentAuth()
  @Idempotent({ scope: 'plt:', platform: true })
  block(
    @Req() req: Request,
    @Param('line_id') lineId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    requireUuid(lineId);
    const input = parseReason(body);
    const actor = requestPrincipal(req).userId;
    return tx.run((client) =>
      this.royalty.transition(
        client,
        lineId,
        'BLOCK',
        { actorId: actor, text: input.reason },
        auditContext(req),
        null,
      ),
    );
  }

  @Post(':line_id/unblock')
  @HttpCode(200)
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  @RequireRecentAuth()
  @Idempotent({ scope: 'plt:', platform: true })
  unblock(
    @Req() req: Request,
    @Param('line_id') lineId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    requireUuid(lineId);
    const actor = requestPrincipal(req).userId;
    return tx.run((client) =>
      this.royalty.transition(
        client,
        lineId,
        'UNBLOCK',
        { actorId: actor },
        auditContext(req),
        null,
      ),
    );
  }

  // ------------------------------------------------------------------ Actions du prestataire

  @Post(':line_id/confirm-payment')
  @HttpCode(200)
  @Roles(['OPERATOR_ADMIN'])
  @RequireRecentAuth()
  @Idempotent({ scope: 'bo:' })
  confirmPayment(
    @Req() req: Request,
    @Param('line_id') lineId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.tenant.actor(req, ['OPERATOR_ADMIN']);
    requireUuid(lineId);
    const input = parsePayment(body);
    return tx.run((client) =>
      this.royalty.transition(
        client,
        lineId,
        'CONFIRM_PAYMENT',
        {
          actorId: actor.principal.userId,
          paidOn: input.paidOn,
          reference: input.reference,
          payoutId: input.payoutId,
        },
        actor.audit,
        actor.operatorId,
      ),
    );
  }

  @Post(':line_id/contest')
  @HttpCode(200)
  @Roles(['OPERATOR_ADMIN'])
  @RequireRecentAuth()
  @Idempotent({ scope: 'bo:' })
  contest(
    @Req() req: Request,
    @Param('line_id') lineId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.tenant.actor(req, ['OPERATOR_ADMIN']);
    requireUuid(lineId);
    const input = parseReason(body);
    return tx.run((client) =>
      this.royalty.transition(
        client,
        lineId,
        'CONTEST',
        { actorId: actor.principal.userId, text: input.reason },
        actor.audit,
        actor.operatorId,
      ),
    );
  }
}

@Controller('operators/:operator_id/royalty-contest-delay')
export class RoyaltyContestDelayController {
  constructor(
    private readonly royalty: RoyaltyService,
    private readonly platform: PlatformAccess,
  ) {}

  @Get()
  get(@Req() req: Request, @Param('operator_id') operatorId: string) {
    const read = this.platform.reader(req, READERS);
    requireUuid(operatorId);
    return read((client) => this.royalty.delay(client, operatorId));
  }

  @Put()
  @HttpCode(200)
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  @RequireRecentAuth()
  @Idempotent({ scope: 'plt:', platform: true })
  set(
    @Req() req: Request,
    @Param('operator_id') operatorId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    requireUuid(operatorId);
    const input = parseDelay(body);
    const userId = requestPrincipal(req).userId;
    return tx.run((client) =>
      this.royalty.setDelay(client, operatorId, input.days, { userId }, auditContext(req)),
    );
  }
}
