// Cas d'isolement de l'e-mail d'essai (WP05) : l'`OPERATOR_ADMIN` de B vise le prestataire de A. Aucun corps :
// le destinataire est toujours la personne connectée.
import { OPERATOR_CONSOLE_OPERATIONS, type BackofficeIsolationCase } from './registry';

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'sendOperatorTestEmail',
    method: 'POST',
    path: (fx) => `/operators/${fx.w.ops.a}/email-settings/test`,
  },
];

for (const c of cases)
  if (!OPERATOR_CONSOLE_OPERATIONS.includes(c.operationId))
    throw new Error(`${c.operationId} : hors de la liste des opérations de la console`);
