// Matrice `x-roles`, 14m lot WP09 : `listOperatorAuditEvents` (PLATFORM_ADMIN seul ; motif en en-tête) et
// `resendCashierAccess` (ORGANIZER_ADMIN seul ; la personne visée est le caissier de l'événement du monde de test).
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  {
    operationId: 'listOperatorAuditEvents',
    note: 'Motif obligatoire (X-Audit-Reason), posé pour tous les rôles : seul PLATFORM_ADMIN aboutit, les autres reçoivent 403.',
    prepare: (fx) => ({
      method: 'GET',
      path: `/operators/${fx.ids.operator_id}/audit-events?limit=5`,
      headers: { 'X-Audit-Reason': 'Contr%C3%B4le%20de%20la%20matrice%20x-roles' },
    }),
  },
  {
    operationId: 'resendCashierAccess',
    note: 'Caissier de l’événement du monde de test ; chaque appel déclaré émet un nouveau code (annule le précédent).',
    prepare: async (fx) => {
      const userId = await fx.owner(async (db) => {
        const { rows } = await db.query<{ user_id: string }>(
          `SELECT user_id::text AS user_id FROM role_assignment
            WHERE role = 'CASHIER' AND scope_id = $1 AND revoked_at IS NULL LIMIT 1`,
          [fx.ids.event_id],
        );
        return rows[0]!.user_id;
      });
      return {
        method: 'POST',
        path: `/operators/${fx.ids.operator_id}/users/${userId}/cashier-access`,
      };
    },
  },
];
