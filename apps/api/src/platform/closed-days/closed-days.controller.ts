// `listClosedDays`, `addClosedDay`, `removeClosedDay` (mission 14i, WP05 ; FR-016, FR-017) : calendrier des jours
// fermés, `PLATFORM_ADMIN` seul. Écritures : réauthentification récente exigée par l'API (garde, avant l'intercepteur
// d'idempotence : aucune clé consommée) puis idempotence de plateforme (`plt:` + `platform: true`, comme les autres
// écritures de la plateforme ; le préfixe `bo:` du prompt est celui des routes de prestataire, et fait refuser une
// route de plateforme). Travail et audit dans `IdempotentTx.run`.
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { auditContext } from '../../audit/audit-context';
import { ProblemException } from '../../errors/problem';
import { requestPrincipal } from '../../identity/principal';
import { RequireRecentAuth } from '../../identity/recent-auth.guard';
import { Roles } from '../../identity/roles.decorator';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../idempotency/idempotent.decorator';
import { PlatformAccess } from '../../organization/platform/platform-access';
import { parseClosedDayCreate, parseClosedDayId, parseCountry, parseYear } from './closed-days.dto';
import { ClosedDaysService } from './closed-days.service';

const PLATFORM = () => ({ type: 'PLATFORM' as const });

@Controller('platform/closed-days')
export class ClosedDaysController {
  constructor(
    private readonly access: PlatformAccess,
    private readonly days: ClosedDaysService,
  ) {}

  @Get()
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  list(@Req() req: Request, @Query('country_code') country?: string, @Query('year') year?: string) {
    const code = parseCountry(country);
    const y = parseYear(year, new Date());
    return this.access.platform(req)((client) => this.days.list(client, code, y));
  }

  @Post()
  @HttpCode(201)
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  @RequireRecentAuth()
  @Idempotent({ scope: 'plt:', platform: true })
  add(@Req() req: Request, @Body() body: unknown, @IdempotentTransaction() tx: IdempotentTx) {
    const input = parseClosedDayCreate(body);
    const userId = requestPrincipal(req).userId;
    return tx.run((client) => this.days.add(client, input, userId, auditContext(req)));
  }

  @Delete(':closed_day_id')
  @HttpCode(204)
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  @RequireRecentAuth()
  @Idempotent({ scope: 'plt:', platform: true })
  async remove(
    @Req() req: Request,
    @Param('closed_day_id') closedDayId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ): Promise<void> {
    const id = parseClosedDayId(closedDayId);
    if (id === null) throw new ProblemException('NOT_FOUND');
    await tx.run((client) => this.days.remove(client, id, auditContext(req)));
  }
}
