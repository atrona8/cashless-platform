// Cas d'isolement de la 14m, lot WP09 : `resendCashierAccess` (ORG-12). Le personnel de B vise une personne CAISSIER de
// A par le chemin de A : refus (403 ou 404), aucun code émis ni écrit chez A. `listOperatorAuditEvents` (plateforme, sans
// objet de prestataire à viser par un autre) a ses preuves dédiées : `integration/audit/operator-audit-read.spec.ts`.
import { ownerRows } from '../../../support/media-fixtures';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.cashierUserA) return;
  const rows = await ownerRows<{ user_id: string }>(
    `SELECT user_id::text AS user_id FROM role_assignment
      WHERE role = 'CASHIER' AND scope_id = $1 AND revoked_at IS NULL LIMIT 1`,
    [fx.w.ids.eventA],
  );
  fx.data.cashierUserA = rows[0]!.user_id;
  fx.secrets.push(fx.data.cashierUserA);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'resendCashierAccess',
    method: 'POST',
    path: (fx) => `/operators/${fx.w.ops.a}/users/${fx.data.cashierUserA}/cashier-access`,
    prepare,
    note: 'Personne CAISSIER de A visée par le chemin de A : refus pour tout le personnel de B, aucun code émis.',
  },
];
