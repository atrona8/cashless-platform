// `listClosedDays`, `addClosedDay`, `removeClosedDay` (mission 14i, WP05 ; FR-016, FR-017 ;
// ADR-413) : calendrier des jours fermés. `PLATFORM_ADMIN` tient les jours du pays,
// `OPERATOR_ADMIN` ceux de son seul prestataire (et lit ceux du pays) : le propriétaire vient de la
// personne authentifiée, jamais du corps. Écritures : réauthentification récente (garde, avant
// l'idempotence : aucune clé consommée) puis idempotence au niveau de la personne (`plt:` pour la
// plateforme, `bo:` pour un prestataire). Travail et audit dans `IdempotentTx.run`.
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { auditContext } from '../../audit/audit-context';
import { ProblemException } from '../../errors/problem';
import { isPlatformPerson } from '../../idempotency/platform-person';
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

const ROLES = ['PLATFORM_ADMIN', 'OPERATOR_ADMIN'] as const;

/** Portée exigée : la plateforme pour ses personnes, sinon le prestataire de la personne. */
const OWN_SCOPE = (req: Request) =>
  isPlatformPerson(req)
    ? { type: 'PLATFORM' as const }
    : { type: 'OPERATOR' as const, id: requestPrincipal(req).operatorId! };

/** Propriétaire des jours écrits ou lus : null pour la plateforme (jours du pays). */
const owner = (req: Request): string | null => requestPrincipal(req).operatorId;

const ownKeyScope = (req: Request): string => (isPlatformPerson(req) ? 'plt:' : 'bo:');

@Controller('platform/closed-days')
export class ClosedDaysController {
  constructor(
    private readonly access: PlatformAccess,
    private readonly days: ClosedDaysService,
  ) {}

  @Get()
  @Roles([...ROLES], OWN_SCOPE)
  list(@Req() req: Request, @Query('country_code') country?: string, @Query('year') year?: string) {
    const code = parseCountry(country);
    const y = parseYear(year, new Date());
    return this.access.reader(req, ['OPERATOR_ADMIN'])((client) =>
      this.days.list(client, code, y, owner(req)),
    );
  }

  @Post()
  @HttpCode(201)
  @Roles([...ROLES], OWN_SCOPE)
  @RequireRecentAuth()
  @Idempotent({ scope: ownKeyScope, platform: 'principal' })
  add(@Req() req: Request, @Body() body: unknown, @IdempotentTransaction() tx: IdempotentTx) {
    const input = parseClosedDayCreate(body);
    const userId = requestPrincipal(req).userId;
    return tx.run((client) => this.days.add(client, input, userId, auditContext(req), owner(req)));
  }

  @Delete(':closed_day_id')
  @HttpCode(204)
  @Roles([...ROLES], OWN_SCOPE)
  @RequireRecentAuth()
  @Idempotent({ scope: ownKeyScope, platform: 'principal' })
  async remove(
    @Req() req: Request,
    @Param('closed_day_id') closedDayId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ): Promise<void> {
    const id = parseClosedDayId(closedDayId);
    if (id === null) throw new ProblemException('NOT_FOUND');
    await tx.run((client) => this.days.remove(client, id, auditContext(req), owner(req)));
  }
}
