// Cas de la matrice x-roles : console du prestataire (mission 14f, WP01 ; interfaces.md §1, ADR-321).
// Les cinq opérations n'admettent que OPERATOR_ADMIN. Rouge attendu « route non servie » jusqu'à la fin de WP05.
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  { operationId: 'getOperatorDashboard' },
  { operationId: 'getOperatorAppLedger' },
  {
    operationId: 'getOperatorEmailSettings',
    note: 'OPERATOR_ADMIN reçoit 404 EMAIL_SETTINGS_NOT_SET tant que rien n’est réglé : ce n’est pas un refus de droit.',
  },
  {
    operationId: 'setOperatorEmailSettings',
    validBody: true,
    note: 'Corps valide du schéma : le service juge le droit avant ou après la validation selon le cas.',
  },
  {
    operationId: 'sendOperatorTestEmail',
    note: 'Sans corps. OPERATOR_ADMIN reçoit 409 (réglage ou mot de passe absent) : ce n’est pas un refus de droit.',
  },
];
