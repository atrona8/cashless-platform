// Cas d'isolement de `listAuditEvents` (14h, WP04). Le personnel de B lit le journal de B : 200 sans aucune ligne
// de A (identifiant d'objet de A absent de la réponse).
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../../support/db';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.auditObjectA) return;
  const objectId = `objet-a-${randomUUID()}`;
  await withOwner(async (db) => {
    await db.query(
      `INSERT INTO audit_log (operator_id, action, object_type, object_id) VALUES ($1, 'ISOLATION_PROBE', 'PROBE', $2)`,
      [fx.w.ops.a, objectId],
    );
  });
  fx.data.auditObjectA = objectId;
  fx.secrets.push(objectId);
}

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'listAuditEvents',
    method: 'GET',
    path: () => '/audit-events?limit=200',
    prepare,
    selfScoped: true,
    note: 'Journal du prestataire de la personne : 200 sans aucune ligne de A pour B.',
  },
];
