// Cas de la matrice des preuves pour les routes de terminal des appels des stands (mission 14i, WP03 ;
// OP-N70). Routes ajoutées par la 14i sans cas dans la matrice : trouvé par la batterie complète du
// 09/12/2026 (le premier test de la matrice refuse toute route de terminal sans cas).
//
// Aucun `ok` : la réponse métier dépend de l'état du terminal laissé par les autres cas (point de vente
// affecté ou non, appel ouvert ou non) ; la matrice exige alors une réponse hors 401 et hors 5xx avec un
// nonce consommé, ce qui prouve que la garde réelle a servi la route. Chaque variante de refus (preuve
// absente, fausse, expirée, d'un autre terminal, rejouée, terminal suspendu ou révoqué) reste exigée.
import type { CaseContext, CaseFile, RouteCase } from './registry';

export const controllers: CaseFile['controllers'] = ['TerminalStandCallsController'];

export function cases(_ctx: CaseContext): Record<string, RouteCase> {
  return {
    'POST /device/stand-calls': {
      server: 'api',
      path: () => '/device/stand-calls',
      body: () => ({ reason: 'OTHER', note: 'matrice des preuves' }),
    },
    'GET /device/stand-calls/current': {
      server: 'api',
      path: () => '/device/stand-calls/current',
    },
    'POST /device/stand-calls/current/cancel': {
      server: 'api',
      path: () => '/device/stand-calls/current/cancel',
    },
  };
}
