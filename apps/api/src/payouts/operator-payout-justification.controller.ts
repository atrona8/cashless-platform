// `getOperatorPayoutJustification` (mission J, ADR-313, WP07) : justificatif d'un versement unique
// au prestataire, `GET /ledgers/{ledger_id}/operator-payout-justification?payout_id=…`. Lecture
// seule. Rôles du contrat : `PLATFORM_ADMIN` et `OPERATOR_ADMIN`. L'`OPERATOR_ADMIN` lit sous la
// RLS de son prestataire ; la personne de la plateforme lit par la fonction étroite de la base
// (ADR-413, OP-N237 levé pour cette lecture).
import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { ProblemException } from '../errors/problem';
import { isPlatformPerson } from '../idempotency/platform-person';
import { PlatformAccess } from '../organization/platform/platform-access';
import { invalid, isUuid, notFound } from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { PayoutTargets } from './payout-target';
import { PayoutsService } from './payouts.service';

@Controller('ledgers/:ledger_id')
export class OperatorPayoutJustificationController {
  constructor(
    private readonly access: TenantAccess,
    private readonly payouts: PayoutsService,
    private readonly platform: PlatformAccess,
    private readonly targets: PayoutTargets,
  ) {}

  @Get('operator-payout-justification')
  async justification(
    @Req() req: Request,
    @Param('ledger_id') ledgerId: string,
    @Query('payout_id') payoutId?: string,
  ) {
    if (isPlatformPerson(req)) return this.forPlatform(req, ledgerId, payoutId);
    const actor = this.access.actor(req, ['PLATFORM_ADMIN', 'OPERATOR_ADMIN']);
    if (!isUuid(payoutId)) throw invalid('payout_id : identifiant de versement attendu.');
    return this.access.read(actor, (client) =>
      this.payouts.justification(client, ledgerId, payoutId),
    );
  }

  /** Grand livre `PLATFORM` d'un événement seulement ; `LEGACY` reste refusé à la plateforme. */
  private async forPlatform(req: Request, ledgerId: string, payoutId: string | undefined) {
    const target = await this.targets.ofLedger(req, ledgerId);
    if (!isUuid(payoutId)) throw invalid('payout_id : identifiant de versement attendu.');
    if (!target) throw notFound();
    const { operatorId, eventId, fundsModel } = target;
    if (fundsModel !== 'PLATFORM' || !eventId) throw new ProblemException('FORBIDDEN');
    // Lecture sous le rôle de la plateforme, journal dans la chaîne du prestataire : la réponse
    // n'est rendue qu'une fois la ligne écrite (ADR-420).
    const read = this.platform.platform(req);
    this.targets.aim(req, target);
    const actor = this.access.actor(req, ['PLATFORM_ADMIN']);
    return this.access.read(actor, async (tenant) => {
      const found = await read((client) =>
        this.payouts.justificationForPlatform(client, { operatorId, eventId, ledgerId }, payoutId),
      );
      await this.payouts.recordPlatformRead(tenant, actor, {
        objectType: 'payout',
        objectId: payoutId,
        ledgerId,
      });
      return found;
    });
  }
}
