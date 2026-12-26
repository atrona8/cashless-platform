// Cas de la matrice x-roles : virement PSP (mission MU, WP10 ; ADR-429), `PLATFORM_ADMIN` seul.
import { randomUUID } from 'node:crypto';
import type { XRolesCase } from './registry';

export const cases: XRolesCase[] = [
  {
    operationId: 'listPspSettlements',
    prepare: (fx) => ({ method: 'GET', path: `/ledgers/${fx.ids.ledger_id}/psp-settlements` }),
  },
  {
    operationId: 'requestPspSettlement',
    note: 'Appel déclaré : 422 si le grand livre du monde n’a pas de compte de ce PSP, jamais 403.',
    prepare: (fx) => ({
      method: 'POST',
      path: `/ledgers/${fx.ids.ledger_id}/psp-settlements/approval-requests`,
      body: { channel: 'WAVE', amount: 100, bank_reference: `VIR-${randomUUID()}` },
    }),
  },
];
