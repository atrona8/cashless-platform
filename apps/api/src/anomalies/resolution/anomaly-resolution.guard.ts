// Garde de `requestAnomalyResolution` : rôle (403), connexion récente (401), puis anomalie du
// prestataire (404), AVANT l'idempotence : un refus n'a aucun effet et ne consomme aucune clé.
// A FAIRE RELIRE PAR UNE PERSONNE (droit d'écriture manuelle).
import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { TenantTx } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import { requestPrincipal } from '../../identity/principal';
import { isRecentAuthTime } from '../../identity/recent-auth.guard';
import type { RolesRequest } from '../../identity/roles.guard';
import { requireAnomalyId } from '../anomalies.dto';

/** Prestataire de la personne, si elle en est `OPERATOR_ADMIN` ; sinon 403. */
export function resolutionOperator(req: Request): string {
  const principal = requestPrincipal(req);
  const operatorId = principal.operatorId;
  const admin = principal.assignments.some(
    (a) => a.role === 'OPERATOR_ADMIN' && a.scopeType === 'OPERATOR' && a.scopeId === operatorId,
  );
  if (operatorId === null || !admin) throw new ProblemException('FORBIDDEN');
  (req as RolesRequest).exercisedRole = 'OPERATOR_ADMIN';
  return operatorId;
}

@Injectable()
export class AnomalyResolutionGuard implements CanActivate {
  constructor(private readonly tenantTx: TenantTx) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const operatorId = resolutionOperator(req);
    if (!isRecentAuthTime(requestPrincipal(req).authTime, Date.now()))
      throw new ProblemException('REAUTH_REQUIRED', { status: 401 });
    const id = requireAnomalyId(String(req.params.anomaly_id));
    const found = await this.tenantTx.run(operatorId, (client) =>
      client.query('SELECT 1 FROM anomaly WHERE id = $1 AND operator_id = $2', [id, operatorId]),
    );
    if (found.rows.length === 0) throw new ProblemException('NOT_FOUND');
    return true;
  }
}
