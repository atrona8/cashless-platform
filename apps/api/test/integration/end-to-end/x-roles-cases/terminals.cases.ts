// Cas de la matrice x-roles : terminals (mission routes-backoffice, WP10 ; interfaces.md §3, research D3).
import type { XRolesCase, XRolesFixture } from './registry';

/** Rattachement `SUPERVISOR`/`EVENT` de la personne du rôle, sur l'événement du monde de test (idempotent). */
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

export const cases: XRolesCase[] = [
  { operationId: 'createDeviceEnrollmentCode' },
  { operationId: 'listDeviceEnrollmentCodes' },
  {
    operationId: 'enrollDevice',
    external:
      'PUBLIC seulement : aucun rôle du personnel déclaré ; le personnel est seulement refusé (sonde).',
  },
  {
    operationId: 'refreshDeviceToken',
    external:
      'DEVICE seulement : aucun rôle du personnel déclaré ; le personnel est seulement refusé (sonde).',
  },
  {
    operationId: 'getDeviceConfig',
    external:
      'DEVICE seulement : aucun rôle du personnel déclaré ; le personnel est seulement refusé (sonde).',
  },
  {
    operationId: 'postDeviceHeartbeat',
    external:
      'DEVICE seulement : aucun rôle du personnel déclaré ; le personnel est seulement refusé (sonde).',
  },
  {
    // 14h, WP03 (ADR-326) : `SUPERVISOR` déclaré en lecture. La personne jouée pour ce rôle reçoit, avant l'appel, un
    // rattachement EVENT sur l'événement du terminal : sa lecture aboutit (200) au lieu d'une liste vide ou d'un 404.
    // Les trois écritures gardent leurs rôles (`SUPERVISOR` refusé : 403).
    operationId: 'listDevices',
    prepare: async (fx, role) => {
      if (role === 'SUPERVISOR') await attachSupervisorToEvent(fx);
      return { method: 'GET', path: '/devices' };
    },
  },
  {
    operationId: 'getDevice',
    prepare: async (fx, role) => {
      if (role === 'SUPERVISOR') await attachSupervisorToEvent(fx);
      return { method: 'GET', path: `/devices/${fx.ids.device_id}` };
    },
  },
  { operationId: 'suspendDevice' },
  { operationId: 'reactivateDevice' },
  { operationId: 'revokeDevice' },
];
