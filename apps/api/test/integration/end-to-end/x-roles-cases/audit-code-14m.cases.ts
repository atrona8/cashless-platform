// Matrice `x-roles`, 14m lot WP09 : `listOperatorAuditEvents` (PLATFORM_ADMIN seul ; motif en en-tête) et
// `resendCashierAccess` (ORGANIZER_ADMIN seul ; la personne visée est le caissier de l'événement du monde de test).
import { freshAssignment } from './mission-e.cases';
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
    note: 'Caissier neuf de l’événement du monde de test à chaque appel (mission E : un caissier qui a ouvert une session de terminal a un compte miroir que le faux du royaume des terminaux ne connaît pas) ; chaque appel déclaré émet un code.',
    prepare: async (fx) => ({
      method: 'POST',
      path: `/operators/${fx.ids.operator_id}/users/${
        (
          await freshAssignment(
            fx,
            { role: 'CASHIER', scopeType: 'EVENT', scopeId: fx.ids.event_id! },
            'ORGANIZER_ADMIN',
          )
        ).userId
      }/cashier-access`,
    }),
  },
];
