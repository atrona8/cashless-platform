// Cas de la matrice des preuves pour la recharge au guichet (mission 6, lot WP09 ; mission RS, WP19 ; C-003 ; OP-N70) :
// `POST /topups/desk` (terminal ET personne, `@CounterAuth`, clé `<série>:<seq>`).
//
// Pas d'amorçage : le terminal de la matrice est partagé avec les cas des paiements (mode d'application que l'on
// ne change pas) et la matrice ne juge que les PREUVES. Avec des preuves valides, la route répond après la garde
// (`422 DEVICE_MODE_NOT_ALLOWED` : le terminal de la matrice n'est pas `TOPUP_DESK`, et la lecture du bracelet
// n'est ni consommée ni écrite) : un nonce consommé prouve que la garde réelle l'a servie. Le comportement
// métier est prouvé en intégration par `test/integration/topups/desk-*.spec.ts`.
//
// `POST /topups/desk/{transaction_id}/correction` (mission RE) : même garde. Aucun jeton de superviseur n'est présenté :
// avec des preuves valides, la route refuse sans rien écrire ; ses règles sont dans `topups/desk-correction.spec.ts`.
import { randomUUID } from 'node:crypto';
import { tapBody } from '../../../support/media-fixtures';
import type { CaseContext, CaseFile, RouteCase } from './registry';

export const controllers: CaseFile['controllers'] = [
  'DeskTopupController',
  'DeskCorrectionController',
];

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
    'POST /topups/desk/{}/correction': {
      server: 'api',
      counter: true,
      path: () => `/topups/desk/${randomUUID()}/correction`,
      body: () => ({
        mode: 'CANCEL',
        currency: 'XOF',
        reason: 'AMOUNT_ERROR',
        cash_session_id: randomUUID(),
        occurred_at: new Date().toISOString(),
        tap: tapBody(ctx.media, ctx.next()),
      }),
      idempotencyKey: (c, who) => c.seqKey(who),
    },
  };
}
