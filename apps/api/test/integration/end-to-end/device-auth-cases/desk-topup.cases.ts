// Cas de la matrice des preuves pour la recharge au guichet (mission 6, lot WP09 ; mission RS, WP19 ; C-003 ; OP-N70) :
// `POST /topups/desk` (terminal ET personne, `@CounterAuth`, clé `<série>:<seq>`).
//
// Pas d'amorçage : le terminal de la matrice est partagé avec les cas des paiements (mode d'application que l'on
// ne change pas) et la matrice ne juge que les PREUVES. Avec des preuves valides, la route répond après la garde
// (`422 DEVICE_MODE_NOT_ALLOWED` : le terminal de la matrice n'est pas `TOPUP_DESK`, et la lecture du bracelet
// n'est ni consommée ni écrite) : un nonce consommé prouve que la garde réelle l'a servie. Le comportement
// métier est prouvé en intégration par `test/integration/topups/desk-*.spec.ts`.
import { tapBody } from '../../../support/media-fixtures';
import type { CaseContext, CaseFile, RouteCase } from './registry';

export const controllers: CaseFile['controllers'] = ['DeskTopupController'];

export function cases(ctx: CaseContext): Record<string, RouteCase> {
  return {
    'POST /topups/desk': {
      server: 'api',
      counter: true,
      path: () => '/topups/desk',
      body: () => ({
        amount: 1000,
        currency: 'XOF',
        method: 'CASH',
        occurred_at: new Date().toISOString(),
        tap: tapBody(ctx.media, ctx.next()),
      }),
      idempotencyKey: (c, who) => c.seqKey(who),
    },
  };
}
