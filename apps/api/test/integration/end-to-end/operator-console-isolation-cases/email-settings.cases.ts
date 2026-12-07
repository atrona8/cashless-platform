// Cas d'isolement du compte d'envoi des e-mails (WP04) : l'`OPERATOR_ADMIN` de B vise le prestataire de A, en lecture
// et en écriture. Le corps de l'écriture est valide : le refus vient de l'isolement, pas de la validation.
import { OPERATOR_CONSOLE_OPERATIONS, type BackofficeIsolationCase } from './registry';

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'getOperatorEmailSettings',
    method: 'GET',
    path: (fx) => `/operators/${fx.w.ops.a}/email-settings`,
  },
  {
    operationId: 'setOperatorEmailSettings',
    method: 'PUT',
    path: (fx) => `/operators/${fx.w.ops.a}/email-settings`,
    body: () => ({
      from_address: 'envoi@isolation.example',
      display_name: 'Isolation',
      smtp_host: 'smtp.isolation.example',
      smtp_port: 587,
      smtp_username: 'isolation-user',
      password: 'isolation-secret-0001',
    }),
  },
];

for (const c of cases)
  if (!OPERATOR_CONSOLE_OPERATIONS.includes(c.operationId))
    throw new Error(`${c.operationId} : hors de la liste des opérations de la console`);
