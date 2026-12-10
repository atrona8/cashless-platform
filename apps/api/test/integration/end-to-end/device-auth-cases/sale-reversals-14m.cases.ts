// Cas de la matrice des preuves pour les routes de terminal des demandes d'annulation hors délai (mission 14m, WP03 ;
// OP-N70). Aucun `ok` : la réponse métier dépend de l'état du terminal (vente, session de vendeur) ; la matrice exige
// alors une réponse hors 401 et hors 5xx avec un nonce consommé, ce qui prouve que la garde réelle a servi la route.
import { randomUUID } from 'node:crypto';
import type { CaseContext, CaseFile, RouteCase } from './registry';

export const controllers: CaseFile['controllers'] = ['TerminalSaleReversalRequestsController'];

export function cases(_ctx: CaseContext): Record<string, RouteCase> {
  return {
    'POST /device/sale-reversal-requests': {
      server: 'api',
      path: () => '/device/sale-reversal-requests',
      body: () => ({
        transaction_id: randomUUID(),
        reason: 'INPUT_ERROR',
        note: 'matrice des preuves',
        vendor_session_id: randomUUID(),
      }),
    },
    'GET /device/sale-reversal-requests': {
      server: 'api',
      path: () => '/device/sale-reversal-requests',
    },
  };
}
