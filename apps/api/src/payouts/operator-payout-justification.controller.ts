// `getOperatorPayoutJustification` (mission J, ADR-313, WP07) : justificatif d'un versement unique au prestataire,
// `GET /ledgers/{ledger_id}/operator-payout-justification?payout_id=…`. Lecture seule. Rôles du contrat :
// `PLATFORM_ADMIN` et `OPERATOR_ADMIN`. Une personne de la plateforme n'a pas de prestataire de transaction sur ce
// chemin (aucun `/operators/{operator_id}/…`) : elle est refusée en 403 tant qu'aucun accès entre prestataires
// n'existe (point soumis au porteur) ; seule la lecture cloisonnée de l'`OPERATOR_ADMIN` est servie.
import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { invalid, isUuid } from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { PayoutsService } from './payouts.service';

@Controller('ledgers/:ledger_id')
export class OperatorPayoutJustificationController {
  constructor(
    private readonly access: TenantAccess,
    private readonly payouts: PayoutsService,
  ) {}

  @Get('operator-payout-justification')
  justification(
    @Req() req: Request,
    @Param('ledger_id') ledgerId: string,
    @Query('payout_id') payoutId?: string,
  ) {
    const actor = this.access.actor(req, ['PLATFORM_ADMIN', 'OPERATOR_ADMIN']);
    if (!isUuid(payoutId)) throw invalid('payout_id : identifiant de versement attendu.');
    return this.access.read(actor, (client) =>
      this.payouts.justification(client, ledgerId, payoutId),
    );
  }
}
