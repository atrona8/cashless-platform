// Cas de la matrice x-roles : liste des corrections de recharges en espèces (mission RE, lot WP07) :
// `SUPERVISOR` et `ORGANIZER_ADMIN` de l'événement, les autres refusés pour droit (403).
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [{ operationId: 'listCashTopupCorrections' }];
