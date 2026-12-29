// Droit de lire un relevé, commun à `getPartyStatement` et au relevé par article : la décision de
// `party-statement-scope.ts`, puis la participation du commerçant à l'événement.
import { ProblemException } from '../errors/problem';
import type { TenantActor } from '../organization/tenant/tenant-access';
import type { TxClient } from '../db/tenant-tx';
import { hasStatementRole, statementAccess, type PartyKind } from './party-statement-scope';
import type { PartyStatementService, StatementEventRow } from './party-statement.service';

/** Rôle insuffisant pour la nature : `403` avant toute lecture (aucun oracle sur l'événement). */
export function assertStatementRole(actor: TenantActor, kind: PartyKind): void {
  if (!hasStatementRole(actor.principal, kind)) throw new ProblemException('FORBIDDEN');
}

export async function authorizeStatement(
  statements: PartyStatementService,
  client: TxClient,
  actor: TenantActor,
  kind: PartyKind,
  partyId: string | null,
  eventId: string,
): Promise<{ event: StatementEventRow; partyId: string | null }> {
  const event = await statements.event(client, eventId);
  const decision = statementAccess(actor.principal, actor.operatorId, kind, partyId, event);
  if (decision.verdict === 'FORBIDDEN') throw new ProblemException('FORBIDDEN');
  if (decision.verdict === 'NOT_FOUND') throw new ProblemException('NOT_FOUND');
  if (
    decision.checkParticipation &&
    !(await statements.participates(client, event.id, decision.partyId!))
  )
    throw new ProblemException('NOT_FOUND');
  return { event, partyId: decision.partyId };
}
