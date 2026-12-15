import { randomUUID } from 'node:crypto';
// Cas de la matrice x-roles : people (mission routes-backoffice, WP10 ; interfaces.md §3, research D3).
import { freshAssignment, managedTarget, personCreatedBy } from './mission-e.cases';
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  { operationId: 'listUsers' },
  { operationId: 'createUser' },
  {
    operationId: 'createStaffInvitation',
    note: 'ADR-375 : e-mail distinct à chaque appel.',
    prepare: (fx) =>
      Promise.resolve({
        method: 'POST',
        path: `/operators/${fx.ids.operator_id}/staff-invitations`,
        body: { display_name: 'Invitée matrice', email: `matrice-${randomUUID()}@festival.test` },
      }),
  },
  {
    operationId: 'createStaffAccount',
    note: 'ADR-346 : e-mail distinct à chaque appel (le faux des comptes refuse un identifiant déjà créé).',
    prepare: (fx) =>
      Promise.resolve({
        method: 'POST',
        path: `/operators/${fx.ids.operator_id}/staff-accounts`,
        body: { display_name: 'Compte matrice', email: `matrice-${randomUUID()}@festival.test` },
      }),
  },
  {
    operationId: 'getUser',
    note: 'Personne que le rôle gère (mission E : hors descendance, 404 identique à une personne inconnue).',
    prepare: async (fx, role) => ({
      method: 'GET',
      path: `/operators/${fx.ids.operator_id}/users/${(await freshAssignment(fx, managedTarget(fx, role))).userId}`,
    }),
  },
  {
    operationId: 'disableUser',
    note: 'Personne neuve que le rôle gère à chaque appel (PLATFORM_ADMIN : un OPERATOR_ADMIN ; les autres : un CASHIER de l’événement).',
    prepare: async (fx, role) => ({
      method: 'POST',
      path: `/operators/${fx.ids.operator_id}/users/${(await freshAssignment(fx, managedTarget(fx, role))).userId}/disable`,
      body: {},
    }),
  },
  {
    operationId: 'sendUserInvitation',
    note: 'ADR-375 : même personne neuve et même droit que disableUser (règle « qui gère qui » de la mission E).',
    prepare: async (fx, role) => ({
      method: 'POST',
      path: `/operators/${fx.ids.operator_id}/users/${(await freshAssignment(fx, managedTarget(fx, role))).userId}/invitation`,
      body: {},
    }),
  },
  {
    operationId: 'grantRole',
    note: 'Personne cible distincte à chaque appel, rôle que l’appelant gère (matrice §2 : PLATFORM_ADMIN → OPERATOR_ADMIN, OPERATOR_ADMIN → PERSONALIZER, ORGANIZER_ADMIN → CASHIER de l’événement, MERCHANT_ADMIN → MERCHANT_ADMIN de son commerçant). Les autres rôles reçoivent le même corps que ORGANIZER_ADMIN.',
    prepare: async (fx, role) => {
      const t = managedTarget(fx, role);
      return {
        method: 'POST',
        path: `/operators/${fx.ids.operator_id}/users/${await personCreatedBy(fx, role)}/role-assignments`,
        body: { role: t.role, scope_type: t.scopeType, scope_id: t.scopeId },
      };
    },
  },
  {
    operationId: 'revokeRole',
    note: 'Attribution fraîche que l’appelant gère (même table que grantRole), créée en propriétaire à chaque appel : un appel déclaré la consomme.',
    prepare: async (fx, role) => ({
      method: 'POST',
      path: `/operators/${fx.ids.operator_id}/role-assignments/${(await freshAssignment(fx, managedTarget(fx, role), role)).assignmentId}/revoke`,
      body: {},
    }),
  },
  { operationId: 'createPlatformAdmin' },
];
