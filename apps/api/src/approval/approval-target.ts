// Accès P10 (ADR-430, OP-N388, accepté par le porteur le 24/12/2026) : une personne de la
// PLATEFORME atteint une demande rattachée à un prestataire, pour la SEULE action
// `PSP_SETTLEMENT`, avec `PLATFORM_ADMIN` et une connexion récente, sur `get`, `approve` et
// `reject` par identifiant. La liste n'est pas touchée. Toute autre demande reste invisible : la
// garde ne désigne rien et la réponse est celle d'un identifiant inconnu. Aucun droit de la base
// n'est ajouté : les prestataires sont lus sous le rôle de la plateforme, la demande dans la
// transaction cloisonnée de chacun. A FAIRE RELIRE PAR UNE PERSONNE.
import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { PlatformTx } from '../db/platform-tx';
import { TenantTx } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { isPlatformPerson } from '../idempotency/platform-person';
import type { PlatformTargetRequest } from '../identity/identity-tenant-context';
import { hasRole, requestPrincipal } from '../identity/principal';
import { isRecentAuthTime } from '../identity/recent-auth.guard';
import { isUuid } from '../organization/platform/platform.dto';

/** Seule action d'un prestataire ouverte à la plateforme : ne pas élargir sans le porteur. */
export const PLATFORM_REACHABLE_ACTION = 'PSP_SETTLEMENT';

@Injectable()
export class ApprovalTargets {
  constructor(
    private readonly platformTx: PlatformTx,
    private readonly tx: TenantTx,
  ) {}

  /** Prestataire de la demande `PSP_SETTLEMENT` désignée ; null pour toute autre demande. */
  async operatorOfPlatformReachable(id: string): Promise<string | null> {
    if (!isUuid(id)) return null;
    const operators = await this.platformTx.run(async (client) => {
      const { rows } = await client.query<{ id: string }>(
        "SELECT id FROM party WHERE kind = 'OPERATOR' ORDER BY id",
      );
      return rows.map((row) => row.id);
    });
    for (const operatorId of operators) {
      const found = await this.tx.run(operatorId, async (client) => {
        const { rows } = await client.query(
          `SELECT 1 FROM approval_request WHERE id = $1 AND operator_id = $2 AND action = $3`,
          [id, operatorId, PLATFORM_REACHABLE_ACTION],
        );
        return rows.length > 0;
      });
      if (found) return operatorId;
    }
    return null;
  }
}

/** Garde de `get`, `approve` et `reject` : tout refus précède l'idempotence. */
@Injectable()
export class PlatformApprovalGuard implements CanActivate {
  constructor(private readonly targets: ApprovalTargets) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    if (!isPlatformPerson(req)) return true;
    const principal = requestPrincipal(req);
    // Sans le rôle, rien n'est cherché : le contrôleur refuse comme avant.
    if (!hasRole(principal, 'PLATFORM_ADMIN')) return true;
    const operatorId = await this.targets.operatorOfPlatformReachable(
      String(req.params.approval_request_id),
    );
    if (operatorId === null) return true;
    if (!isRecentAuthTime(principal.authTime, Date.now()))
      throw new ProblemException('REAUTH_REQUIRED', { status: 401 });
    (req as PlatformTargetRequest).platformTargetOperatorId = operatorId;
    return true;
  }
}
