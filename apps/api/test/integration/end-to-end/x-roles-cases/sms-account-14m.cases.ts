// Mission 14m (WP06) : compte SMS par prestataire (PLT-09), réservé à PLATFORM_ADMIN.
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  { operationId: 'getOperatorSmsAccount' },
  {
    operationId: 'setOperatorSmsAccount',
    validBody: true,
    note: 'Corps valide du schéma : le droit est jugé avant la validation, le corps valide évite un 422 masquant.',
  },
  {
    operationId: 'setOperatorSmsAccountState',
    validBody: true,
    note: 'PLATFORM_ADMIN reçoit 409 (compte absent, secret absent ou essai manquant) : ce n’est pas un refus de droit.',
  },
  {
    operationId: 'testOperatorSmsAccount',
    note: 'Sans corps. PLATFORM_ADMIN reçoit 409 (secret absent) : ce n’est pas un refus de droit.',
  },
];
