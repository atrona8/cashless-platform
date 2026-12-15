// Amorçage direct (propriétaire) d'une demande d'annulation EN ATTENTE, pour les cas d'isolement et de la matrice
// x-roles (14m, WP03) : terminal, point de vente, vendeur, session et vente synthétique (sans écritures) ; la demande
// elle-même est insérée telle quelle (aucune fonction de la base n'est jouée : ce qui est testé, c'est la route).
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { testPinDigester } from '../../support/app';
import { asOperator, seedPos, seedVendor } from '../vendors/vendor-fixtures';

export interface SeededRequest {
  requestId: string;
  transactionId: string;
  deviceId: string;
  serial: string;
}

export async function seedPendingRequest(
  db: Client,
  input: { operatorId: string; eventId: string; ledgerId: string; actorId?: string },
): Promise<SeededRequest> {
  const actorId =
    input.actorId ??
    (
      await db.query<{ id: string }>(
        `SELECT u.id FROM app_user u JOIN role_assignment a ON a.user_id = u.id AND a.revoked_at IS NULL
          WHERE u.operator_id = $1 AND u.status = 'ACTIVE' AND a.role = 'OPERATOR_ADMIN' ORDER BY u.id LIMIT 1`,
        [input.operatorId],
      )
    ).rows[0]!.id;
  const pos = await seedPos(db, {
    operatorId: input.operatorId,
    eventId: input.eventId,
    name: `Stand annulation ${randomUUID().slice(0, 8)}`,
  });
  const vendorId = await seedVendor(db, {
    operatorId: input.operatorId,
    merchantId: pos.merchantId,
    actorId,
    displayName: 'Vendeur de la demande',
    pinHash: await testPinDigester().hash('135790'),
  });
  const deviceId = randomUUID();
  const sessionId = randomUUID();
  const transactionId = randomUUID();
  const requestId = randomUUID();
  const serial = `SRR-${deviceId.slice(0, 8)}`;
  await db.query(
    `INSERT INTO device (id, operator_id, kind, app_mode, event_id, pos_id, serial, status)
     VALUES ($1, $2, 'POS', 'CATALOG_POS', $3, $4, $5, 'ACTIVE')`,
    [deviceId, input.operatorId, input.eventId, pos.posId, serial],
  );
  await asOperator(db, input.operatorId, async () => {
    await db.query(
      `INSERT INTO vendor_session (id, operator_id, vendor_id, device_id, opened_at, expires_at)
       VALUES ($1, $2, $3, $4, now(), now() + interval '12 hours')`,
      [sessionId, input.operatorId, vendorId, deviceId],
    );
    await db.query('ALTER TABLE journal_transaction DISABLE TRIGGER USER');
    try {
      await db.query(
        `INSERT INTO journal_transaction (id, operator_id, ledger_id, event_id, type, idempotency_key, request_hash,
                                          occurred_at, recorded_at, source, device_id)
         VALUES ($1, $2, $3, $4, 'PURCHASE', $5, 'synthetique', now(), now() - interval '2 hours', 'ONLINE', $6)`,
        [
          transactionId,
          input.operatorId,
          input.ledgerId,
          input.eventId,
          `srr:${transactionId}`,
          deviceId,
        ],
      );
    } finally {
      await db.query('ALTER TABLE journal_transaction ENABLE TRIGGER USER');
    }
    await db.query(
      `INSERT INTO sale_reversal_request (id, operator_id, event_id, transaction_id, device_id, vendor_id,
                                          vendor_session_id, reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'INPUT_ERROR')`,
      [requestId, input.operatorId, input.eventId, transactionId, deviceId, vendorId, sessionId],
    );
  });
  return { requestId, transactionId, deviceId, serial };
}
