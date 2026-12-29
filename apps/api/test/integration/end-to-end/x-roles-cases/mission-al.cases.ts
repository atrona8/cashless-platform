// Cas de la matrice x-roles de la mission AL. WP08 : résolution d'une anomalie, `OPERATOR_ADMIN`
// seul (ADR-433). Chaque lot ajoute ici ses opérations.
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  { operationId: 'requestAnomalyResolution' },
  // WP13 : réglage des comptes SMS, `PLATFORM_ADMIN` seul.
  { operationId: 'getPlatformSmsPolicy' },
  { operationId: 'setPlatformSmsPolicy', validBody: true },
  {
    operationId: 'getMerchantArticleStatement',
    prepare: (fx) => ({
      method: 'GET',
      path: `/operators/${fx.ids.operator_id}/events/${fx.ids.event_id}/statements/merchant-articles?party_id=${fx.ids.merchant_id}`,
    }),
  },
];
