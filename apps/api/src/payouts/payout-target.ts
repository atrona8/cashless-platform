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
}

const BY_LEDGER = `SELECT l.id AS "ledgerId",
    CASE WHEN l.scope_type = 'EVENT' THEN l.scope_id END AS "eventId"
  FROM ledger l WHERE l.id = $1`;
const BY_PAYOUT = `SELECT l.id AS "ledgerId",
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

  /** Versement visible du prestataire de la session (RLS) : ne désigne rien sur la requête. */
  async owns(operatorId: string, payoutId: string): Promise<boolean> {
    if (!isUuid(payoutId)) return false;
    return this.tx.run(operatorId, async (client) => {
      const { rows } = await client.query('SELECT 1 FROM payout WHERE id = $1', [payoutId]);
      return rows.length > 0;
    });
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
 * récente, puis prestataire du versement visé. Garde : tout refus précède l'idempotence.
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
    this.targets.aim(req, target);
    return true;
  }
}

/**
 * `confirmPayout` : la plateforme seule. Le refus d'une personne d'un prestataire précède la
 * validation du corps ; son administrateur garde le `404` d'un versement inconnu ou d'un autre
 * prestataire, les autres reçoivent `403`. Une personne de la plateforme sans versement visé n'a
 * aucun prestataire : la route la refuse (403, inchangé).
 */
@Injectable()
export class PayoutConfirmGuard implements CanActivate {
  constructor(private readonly targets: PayoutTargets) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    if (!isPlatformPerson(req)) {
      const { operatorId, assignments } = requestPrincipal(req);
      if (
        operatorId !== null &&
        assignments.some((a) => a.role === 'OPERATOR_ADMIN') &&
        !(await this.targets.owns(operatorId, payoutParam(req)))
      )
        throw notFound();
      throw new ProblemException('FORBIDDEN', {
        detail: 'Le résultat de ce versement est saisi par la plateforme.',
      });
    }
    const target = await this.targets.ofPayout(req, payoutParam(req));
    if (!target) return true;
    assertRecentAuth(req);
    this.targets.aim(req, target);
    return true;
  }
}
