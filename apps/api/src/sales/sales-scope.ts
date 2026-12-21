// Portée d'une personne sur les ventes d'un événement (ADR-235, D6). Une seule règle, partagée par la liste des ventes
// (`listEventSales`, `getSale`) et par les graphes d'un événement (ADR-409) :
//  - un rôle large tenu sur l'événement ou une portée englobante : toutes les ventes (`null`) ;
//  - sinon `MERCHANT_ADMIN` d'un commerçant (attribution de portée MERCHANT seule) : ses commerçants qui participent
//    à l'événement, quel que soit le filtre demandé ;
//  - sinon `404`, sans aucun indice.
import type { TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import type { Principal, Role } from '../identity/principal';
import { exercisedRole, type ScopeLink } from '../identity/scope-resolver';

/** `null` : toutes les ventes de l'événement ; sinon commerçants dont la personne voit les ventes. */
export type MerchantScope = readonly string[] | null;

export async function merchantScopeOf(
  client: TxClient,
  principal: Principal,
  chain: readonly ScopeLink[],
  eventId: string | null,
  wideRoles: readonly Role[],
): Promise<MerchantScope> {
  if (exercisedRole(principal, wideRoles, chain)) return null;
  const own = principal.assignments
    .filter((a) => a.role === 'MERCHANT_ADMIN' && a.scopeType === 'MERCHANT' && a.scopeId)
    .map((a) => a.scopeId as string);
  if (own.length === 0 || eventId === null) throw new ProblemException('NOT_FOUND');
  const { rows } = await client.query<{ merchant_id: string }>(
    `SELECT DISTINCT merchant_id FROM merchant_participation
      WHERE event_id = $1 AND merchant_id = ANY($2::uuid[])`,
    [eventId, own],
  );
  if (rows.length === 0) throw new ProblemException('NOT_FOUND');
  return rows.map((r) => r.merchant_id).sort();
}
