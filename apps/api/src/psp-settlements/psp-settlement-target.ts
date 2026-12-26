// Prestataire du grand livre visé par une personne de la plateforme sur les routes du virement PSP
// (ADR-429, ADR-430) : retrouvé EN BASE, jamais lu dans la requête (`PayoutTargets`). Tout refus
// précède l'idempotence : rôle, puis connexion récente (écriture), puis grand livre (404).
// A FAIRE RELIRE PAR UNE PERSONNE (accès d'une personne de la plateforme à un prestataire).
import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { ProblemException } from '../errors/problem';
import { assertPlatformAdmin } from '../idempotency/platform-person';
import { requestPrincipal } from '../identity/principal';
import { isRecentAuthTime } from '../identity/recent-auth.guard';
import { notFound } from '../organization/platform/platform.dto';
import { PayoutTargets } from '../payouts/payout-target';

async function aimAtLedger(targets: PayoutTargets, req: Request): Promise<boolean> {
  const target = await targets.ofLedger(req, String(req.params.ledger_id));
  // Un grand livre hors événement n'a pas de virement.
  if (!target || target.eventId === null) throw notFound();
  targets.aim(req, target);
  return true;
}

/** Lecture : `PLATFORM_ADMIN` seul. */
@Injectable()
export class PspSettlementReadGuard implements CanActivate {
  constructor(private readonly targets: PayoutTargets) {}

  canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    assertPlatformAdmin(req);
    return aimAtLedger(this.targets, req);
  }
}

/** Demande : `PLATFORM_ADMIN` seul et connexion de moins de 300 secondes. */
@Injectable()
export class PspSettlementWriteGuard implements CanActivate {
  constructor(private readonly targets: PayoutTargets) {}

  canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    assertPlatformAdmin(req);
    if (!isRecentAuthTime(requestPrincipal(req).authTime, Date.now()))
      throw new ProblemException('REAUTH_REQUIRED', { status: 401 });
    return aimAtLedger(this.targets, req);
  }
}
