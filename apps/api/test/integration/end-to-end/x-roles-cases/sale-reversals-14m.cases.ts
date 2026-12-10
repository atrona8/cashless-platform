// Cas de la matrice x-roles : demandes d'annulation hors délai (mission 14m, WP03). Deux opérations du terminal
// (`DEVICE` seul : le personnel est seulement refusé par la sonde) et trois du personnel. Chaque cas amorce la demande
// que la route désigne pour que le refus d'un rôle non déclaré vienne du DROIT et non d'un identifiant inconnu.
import { seedPendingRequest } from '../../sale-reversal-requests/seed-request';
import type { PreparedCall, XRolesCase, XRolesFixture } from './registry';

const DEVICE_ONLY =
  'DEVICE seulement : aucun rôle du personnel déclaré ; le personnel est seulement refusé (sonde).';

/** Rattachement `SUPERVISOR`/`EVENT` de la personne du rôle (l'écriture du superviseur n'admet que cette portée). */
async function attachSupervisorToEvent(fx: XRolesFixture): Promise<void> {
  await fx.owner((db) =>
    db.query(
      `INSERT INTO role_assignment (user_id, role, scope_type, scope_id)
       SELECT r.user_id, 'SUPERVISOR', 'EVENT', $2::uuid
         FROM role_assignment r
        WHERE r.role = 'SUPERVISOR' AND r.scope_type = 'ORGANIZER' AND r.scope_id = $1::uuid
          AND r.revoked_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM role_assignment e
                           WHERE e.user_id = r.user_id AND e.role = 'SUPERVISOR'
                             AND e.scope_type = 'EVENT' AND e.scope_id = $2::uuid
                             AND e.revoked_at IS NULL)`,
      [fx.ids.organizer_id, fx.ids.event_id],
    ),
  );
}

async function pending(fx: XRolesFixture): Promise<string> {
  const seeded = await fx.owner((db) =>
    seedPendingRequest(db, {
      operatorId: fx.ids.operator_id!,
      eventId: fx.ids.event_id!,
      ledgerId: fx.ids.ledger_id!,
    }),
  );
  return seeded.requestId;
}

const call = (method: PreparedCall['method'], path: string, body?: unknown): PreparedCall => ({
  method,
  path,
  body,
});

export const cases: XRolesCase[] = [
  { operationId: 'createSaleReversalRequest', external: DEVICE_ONLY },
  { operationId: 'listDeviceSaleReversalRequests', external: DEVICE_ONLY },
  {
    operationId: 'listEventSaleReversalRequests',
    prepare: async (fx, role) => {
      if (role === 'SUPERVISOR') await attachSupervisorToEvent(fx);
      return call('GET', `/events/${fx.ids.event_id}/sale-reversal-requests`);
    },
  },
  {
    operationId: 'validateSaleReversalRequest',
    prepare: async (fx, role) => {
      if (role === 'SUPERVISOR') await attachSupervisorToEvent(fx);
      return call('POST', `/sale-reversal-requests/${await pending(fx)}/validate`, {});
    },
    note: 'Vente synthétique sans écritures : le superviseur déclaré atteint la base (jamais 403) ; la validation réelle est prouvée par sale-reversal-requests.spec.ts.',
  },
  {
    operationId: 'refuseSaleReversalRequest',
    prepare: async (fx, role) => {
      if (role === 'SUPERVISOR') await attachSupervisorToEvent(fx);
      return call('POST', `/sale-reversal-requests/${await pending(fx)}/refuse`, {
        refusal_reason: 'Motif de refus de la matrice',
      });
    },
  },
];
