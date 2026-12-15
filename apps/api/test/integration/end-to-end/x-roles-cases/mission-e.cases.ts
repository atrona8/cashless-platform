// Cas de la matrice x-roles : mission E, personnel et droits (WP14, T068 ; interfaces.md §1.1, §2, research D3).
// Les 8 opérations ajoutées, plus les aides de préparation des opérations modifiées par la mission (`people.cases.ts`) :
// personnes cibles dans la portée de chaque rôle joué, `OPERATOR_ADMIN` désormais sans `SUPERVISOR`, `CASHIER`,
// `MERCHANT_ADMIN`. Le monde de test porte les rôles `SUPERVISOR` et `CASHIER` avec leur portée d'origine ; la règle
// de portée `EVENT` seule (ADR-358) est prouvée par la matrice SC-001 (`staff-rights-matrix.spec.ts`).
import { randomUUID } from 'node:crypto';
import type { StaffRole, XRolesCase, XRolesFixture } from './registry';

const TERMINAL_ONLY =
  'DEVICE seulement : aucun rôle du personnel déclaré ; le personnel est seulement refusé (sonde).';

type RoleTarget = { role: string; scopeType: string; scopeId: string };

/** Rôle, type et portée d'une personne que `role` gère (jamais lui-même), dans le monde de test. */
export function managedTarget(fx: XRolesFixture, role: StaffRole): RoleTarget {
  switch (role) {
    case 'PLATFORM_ADMIN':
      return { role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: fx.ids.operator_id! };
    case 'OPERATOR_ADMIN':
      return { role: 'PERSONALIZER', scopeType: 'OPERATOR', scopeId: fx.ids.operator_id! };
    case 'MERCHANT_ADMIN':
      return { role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: fx.ids.merchant_id! };
    default:
      // ORGANIZER_ADMIN gère `CASHIER` d'un événement de son organisateur ; les autres rôles sont refusés.
      return { role: 'CASHIER', scopeType: 'EVENT', scopeId: fx.ids.event_id! };
  }
}

/**
 * Personne neuve créée par `role` (`created_by`) : elle est dans sa descendance même sans rôle, comme après
 * `createUser` (interfaces.md §2, invariant 2).
 */
export async function personCreatedBy(fx: XRolesFixture, role: StaffRole): Promise<string> {
  const subject = `sub-${randomUUID()}`;
  return fx.owner(
    async (db) =>
      (
        await db.query<{ id: string }>(
          `INSERT INTO app_user (operator_id, issuer, subject, email, display_name, created_by)
           SELECT $2::uuid, c.issuer, $3, $3 || '@test.local', 'Personne de test', c.id
             FROM app_user c WHERE c.id = $1 RETURNING id`,
          [fx.userOf(role), fx.ids.operator_id, subject],
        )
      ).rows[0]!.id,
  );
}

/** Attribution fraîche, créée en propriétaire, pour une personne neuve ; rend la personne et l'attribution. */
export async function freshAssignment(
  fx: XRolesFixture,
  target: RoleTarget,
  creator?: StaffRole,
): Promise<{ userId: string; assignmentId: string }> {
  const userId = creator ? await personCreatedBy(fx, creator) : await fx.newTargetUser();
  const assignmentId = await fx.owner(
    async (db) =>
      (
        await db.query<{ id: string }>(
          `INSERT INTO role_assignment (user_id, role, scope_type, scope_id)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [userId, target.role, target.scopeType, target.scopeId],
        )
      ).rows[0]!.id,
  );
  return { userId, assignmentId };
}

/** Personne désactivée par l'API (`OPERATOR_ADMIN`, ou `PLATFORM_ADMIN` pour un `OPERATOR_ADMIN`). */
export async function disabledPerson(fx: XRolesFixture, role: StaffRole): Promise<string> {
  const { userId } = await freshAssignment(fx, managedTarget(fx, role));
  const actor: StaffRole = role === 'PLATFORM_ADMIN' ? 'PLATFORM_ADMIN' : 'OPERATOR_ADMIN';
  const res = await fx.call(actor, {
    method: 'POST',
    path: `/operators/${fx.ids.operator_id}/users/${userId}/disable`,
    body: {},
  });
  if (res.status !== 200) throw new Error(`personne non désactivée : ${res.status}`);
  return userId;
}

/** Première personne ayant un rôle `CASHIER` actif sur l'événement du monde de test. */
async function eventCashier(fx: XRolesFixture): Promise<string> {
  const id = await fx.owner(
    async (db) =>
      (
        await db.query<{ user_id: string }>(
          `SELECT user_id FROM role_assignment
            WHERE role = 'CASHIER' AND scope_type = 'EVENT' AND scope_id = $1 AND revoked_at IS NULL
            ORDER BY id LIMIT 1`,
          [fx.ids.event_id],
        )
      ).rows[0]?.user_id,
  );
  if (!id) throw new Error('aucun caissier dans le monde de test');
  return id;
}

export const cases: XRolesCase[] = [
  {
    operationId: 'enableUser',
    conditionalRoles: ['PLATFORM_ADMIN'],
    note: 'ÉCART À SOUMETTRE AU PORTEUR (WP14) : user_reactivate (0128) refuse PLATFORM_ADMIN (CL001, 403) alors que le contrat et interfaces.md §2 l’admettent ; le rôle n’est donc pas exigé admis ici (staff-rights-matrix.spec.ts nomme la cellule). Personne désactivée à chaque appel (PLATFORM_ADMIN : un OPERATOR_ADMIN ; les autres : un CASHIER de l’événement, qu’il gère).',
    prepare: async (fx, role) => ({
      method: 'POST',
      path: `/operators/${fx.ids.operator_id}/users/${await disabledPerson(fx, role)}/enable`,
      body: {},
    }),
  },
  { operationId: 'activateCashier', external: TERMINAL_ONLY },
  { operationId: 'createStaffSession', external: TERMINAL_ONLY },
  { operationId: 'createApprovalToken', external: TERMINAL_ONLY },
  { operationId: 'activateVendor', external: TERMINAL_ONLY },
  {
    operationId: 'changeVendorPin',
    external:
      'VENDOR et DEVICE seulement : aucun rôle du personnel déclaré ; le personnel est seulement refusé (sonde).',
  },
  {
    operationId: 'unlockVendor',
    partial:
      'Voie personne seule : le vendeur du monde n’est pas bloqué (409 admis pour un rôle déclaré) ; la voie terminal et le déblocage réel sont prouvés par vendor-unlock.spec.ts et staff-login-journey.spec.ts.',
    note: 'Le droit est jugé avant l’état du vendeur : un rôle déclaré n’est jamais refusé pour droit.',
  },
  {
    operationId: 'unlockCashier',
    partial:
      'Voie personne seule : le caissier du monde n’est pas bloqué (409 admis pour un rôle déclaré) ; la voie terminal et le déblocage réel sont prouvés par cashier-unlock.spec.ts et staff-login-journey.spec.ts.',
    note: 'Le droit est jugé avant l’état du caissier : un rôle déclaré n’est jamais refusé pour droit.',
    prepare: async (fx) => ({
      method: 'POST',
      path: `/cashiers/${await eventCashier(fx)}/unlock`,
      body: {},
    }),
  },
];
