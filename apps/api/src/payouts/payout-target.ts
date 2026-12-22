// Prestataire visé par une personne de la PLATEFORME sur un versement (ADR-413 ; OP-N237, partie
// versements). Les chemins `/payouts/{payout_id}/…` et `/ledgers/{ledger_id}/…` ne nomment aucun
// prestataire : il est retrouvé EN BASE à partir de l'objet visé, jamais dans la requête, puis posé
// sur elle pour `IdentityTenantContext`. Aucun droit de la base n'est ajouté : les prestataires
// sont lus sous le rôle de la plateforme, l'objet dans la transaction cloisonnée de chacun. A FAIRE
// RELIRE PAR UNE PERSONNE (accès d'une personne de la plateforme à un prestataire).
import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { TenantTx } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { assertPlatformAdmin, isPlatformPerson } from '../idempotency/platform-person';
import type { PlatformTargetRequest } from '../identity/identity-tenant-context';
import { requestPrincipal } from '../identity/principal';
import { isRecentAuthTime } from '../identity/recent-auth.guard';
import { PlatformAccess } from '../organization/platform/platform-access';
import { isUuid, notFound } from '../organization/platform/platform.dto';

export interface PayoutTarget {
  operatorId: string;
  ledgerId: string;
  /** Événement du grand livre ; null pour un autre grand livre. */
  eventId: string | null;
  fundsModel: 'LEGACY' | 'PLATFORM';
}

const BY_LEDGER = `SELECT l.id AS "ledgerId", l.funds_model AS "fundsModel",
    CASE WHEN l.scope_type = 'EVENT' THEN l.scope_id END AS "eventId"
  FROM ledger l WHERE l.id = $1`;
const BY_PAYOUT = `SELECT l.id AS "ledgerId", l.funds_model AS "fundsModel",
    CASE WHEN l.scope_type = 'EVENT' THEN l.scope_id END AS "eventId"
  FROM payout po JOIN ledger l ON l.id = po.ledger_id WHERE po.id = $1`;

@Injectable()
export class PayoutTargets {
  constructor(
    private readonly platform: PlatformAccess,
    private readonly tx: TenantTx,
  ) {}

  ofLedger(req: Request, ledgerId: string): Promise<PayoutTarget | null> {
    return this.find(req, BY_LEDGER, ledgerId);
  }

  ofPayout(req: Request, payoutId: string): Promise<PayoutTarget | null> {
    return this.find(req, BY_PAYOUT, payoutId);
  }

  /** Désigne le prestataire de la transaction de cette requête (personne de la plateforme). */
  aim(req: Request, target: PayoutTarget): void {
    (req as PlatformTargetRequest).platformTargetOperatorId = target.operatorId;
  }

  /** `PLATFORM_ADMIN` seulement ; un essai par prestataire (ils sont peu nombreux). */
  private async find(req: Request, sql: string, id: string): Promise<PayoutTarget | null> {
    const operators = await this.platform.platform(req)(async (client) => {
      const { rows } = await client.query<{ id: string }>(
        "SELECT id FROM party WHERE kind = 'OPERATOR' ORDER BY id",
      );
      return rows.map((row) => row.id);
    });
    if (!isUuid(id)) return null;
    for (const operatorId of operators) {
      const found = await this.tx.run(operatorId, async (client) => {
        const { rows } = await client.query<Omit<PayoutTarget, 'operatorId'>>(sql, [id]);
        return rows[0];
      });
      if (found) return { operatorId, ...found };
    }
    return null;
  }
}

function assertRecentAuth(req: Request): void {
  if (!isRecentAuthTime(requestPrincipal(req).authTime, Date.now()))
    throw new ProblemException('REAUTH_REQUIRED', { status: 401 });
}

const payoutParam = (req: Request): string => String(req.params.payout_id);

/**
 * Écritures de la plateforme sur le versement unique : `PLATFORM_ADMIN` seul, réauthentification
 * récente, puis prestataire d'un versement `PLATFORM` (un versement `LEGACY` est refusé avant : la
 * plateforme n'y reçoit aucun prestataire). Garde : tout refus précède l'idempotence.
 */
@Injectable()
export class PlatformPayoutGuard implements CanActivate {
  constructor(private readonly targets: PayoutTargets) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    assertPlatformAdmin(req);
    assertRecentAuth(req);
    const target = await this.targets.ofPayout(req, payoutParam(req));
    if (!target) throw notFound();
    if (target.fundsModel !== 'PLATFORM') throw new ProblemException('FORBIDDEN');
    this.targets.aim(req, target);
    return true;
  }
}

/**
 * `confirmPayout`, partagé avec `LEGACY` : seule une personne de la plateforme sur un versement
 * `PLATFORM` reçoit un prestataire. Sur un versement `LEGACY`, elle reste refusée (403, inchangé).
 */
@Injectable()
export class PayoutConfirmGuard implements CanActivate {
  constructor(private readonly targets: PayoutTargets) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    if (!isPlatformPerson(req)) return true;
    const target = await this.targets.ofPayout(req, payoutParam(req));
    if (target?.fundsModel !== 'PLATFORM') return true;
    assertRecentAuth(req);
    this.targets.aim(req, target);
    return true;
  }
}
