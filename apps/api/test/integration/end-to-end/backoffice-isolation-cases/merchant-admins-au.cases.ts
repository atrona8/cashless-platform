// Cas d'isolement des administrateurs du commerçant (MCH-08, mission AU, WP16, ADR-380) : le personnel de B ne peut ni
// inviter, ni relancer, ni retirer un administrateur d'un commerçant de A (403 ou 404), l'état de A ne bouge pas et
// aucun identifiant de A n'apparaît dans la réponse.
import { randomUUID } from 'node:crypto';
import { withOwner } from '../../../support/db';
import type { BackofficeFixture, BackofficeIsolationCase } from './registry';

async function prepare(fx: BackofficeFixture): Promise<void> {
  if (fx.data.merchantAdminsAuMerchantId) return;
  const merchantId = randomUUID();
  const { userId, assignmentId } = await withOwner(async (db) => {
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, parent_id)
       VALUES ($1, 'MERCHANT', $2, 'Commerçant administrateurs AU', $3)`,
      [merchantId, fx.w.ops.a, fx.w.ids.organizerA],
    );
    const person = await fx.w.idp.createPerson(db, {
      operatorId: fx.w.ops.a,
      roles: [{ role: 'MERCHANT_ADMIN', scopeType: 'MERCHANT', scopeId: merchantId }],
    });
    const ra = await db.query<{ id: string }>(
      `SELECT id FROM role_assignment WHERE user_id = $1 AND role = 'MERCHANT_ADMIN'`,
      [person.userId],
    );
    return { userId: person.userId, assignmentId: ra.rows[0]!.id };
  });
  fx.data.merchantAdminsAuMerchantId = merchantId;
  fx.data.merchantAdminsAuAssignmentId = assignmentId;
  fx.secrets.push(merchantId, assignmentId, userId);
}

const base = (fx: BackofficeFixture): string =>
  `/merchants/${fx.data.merchantAdminsAuMerchantId}/admins`;

export const cases: BackofficeIsolationCase[] = [
  {
    operationId: 'inviteMerchantAdmin',
    method: 'POST',
    path: base,
    body: () => ({ display_name: 'Intruse', email: `intruse-${randomUUID()}@festival.test` }),
    prepare,
  },
  {
    operationId: 'resendMerchantAdminInvitation',
    method: 'POST',
    path: (fx) => `${base(fx)}/${fx.data.merchantAdminsAuAssignmentId}/invitation`,
    prepare,
  },
  {
    operationId: 'removeMerchantAdmin',
    method: 'POST',
    path: (fx) => `${base(fx)}/${fx.data.merchantAdminsAuAssignmentId}/remove`,
    prepare,
  },
];
