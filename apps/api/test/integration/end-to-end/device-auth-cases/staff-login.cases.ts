// Cas de la matrice des preuves pour les routes de connexion du personnel (mission E, WP08 ; C-003 ; OP-N70) :
// `POST /staff-sessions` (`createStaffSession`, terminal seul), `POST /cashiers/{}/unlock` (`unlockCashier`, garde
// exclusive « terminal ou personne ») ; WP07 (`activateCashier`) et WP10 (`createApprovalToken`) y figurent aussi, ce
// sont des routes de terminal seul.
//
// Pas d'amorçage : la matrice ne juge que les PREUVES. Avec des preuves valides la route répond après la garde
// (`422` de mode ou de forme, `403 APPROVAL_REQUIRED` sans jeton sur place) : un nonce consommé prouve que la garde
// réelle l'a servie. Le comportement métier est prouvé par `test/integration/identity/*.spec.ts`.
import { randomUUID } from 'node:crypto';
import type { CaseFile, RouteCase } from './registry';

export const controllers: CaseFile['controllers'] = [
  'StaffSessionController',
  'CashierUnlockController',
  'CashierActivationController',
  'ApprovalTokenController',
  // WP14 (refus 1) : routes de terminal des vendeurs ajoutées par la mission E.
  'VendorActivationController',
];

export function cases(): Record<string, RouteCase> {
  const cashier = randomUUID();
  const vendor = randomUUID();
  return {
    'POST /vendors/{}/activate': {
      server: 'api',
      path: () => `/vendors/${vendor}/activate`,
      // PIN trop simple : `422 PIN_TOO_WEAK` AVANT de compter l'essai de code (aucun amorçage, preuves seules).
      body: () => ({ code: '12345678', pin: '111111' }),
    },
    'POST /vendors/{}/pin-change': {
      server: 'api',
      path: () => `/vendors/${vendor}/pin-change`,
      // Nouveau PIN trop simple : refusé après la garde, sans session de vendeur à amorcer.
      body: () => ({ old_pin: '482915', new_pin: '111111' }),
    },
    'POST /vendors/{}/unlock': {
      server: 'api',
      exclusive: 'person',
      path: () => `/vendors/${vendor}/unlock`,
      idempotencyKey: (c, who) => c.seqKey(who),
    },
    'POST /staff-sessions': {
      server: 'api',
      path: () => '/staff-sessions',
      body: () => ({ cashier_id: cashier, pin: '482915' }),
    },
    'POST /cashiers/{}/activate': {
      server: 'api',
      path: () => `/cashiers/${cashier}/activate`,
      body: () => ({ code: '12345678', pin: '482915' }),
    },
    'POST /approval-tokens': {
      server: 'api',
      // Session du caissier facultative : le valideur ne peut pas être la personne connectée.
      staffOptional: true,
      path: () => '/approval-tokens',
      body: () => ({
        approver_id: randomUUID(),
        pin: '482915',
        operation_id: 'unlockCashier',
        act_hash: 'a'.repeat(64),
      }),
    },
    'POST /cashiers/{}/unlock': {
      server: 'api',
      exclusive: 'person',
      path: () => `/cashiers/${cashier}/unlock`,
      idempotencyKey: (c, who) => c.seqKey(who),
    },
  };
}
