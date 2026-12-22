// Monde de test des photos de reçus (mission RS, WP07) : un événement `PLATFORM` en service, une
// session de caisse ouverte, et des achats « Autre » écrits par le propriétaire de la base
// (`post_transaction` puis `record_other_payment`) : la route d'achat est au lot WP08. La photo est
// rangée par le vrai `ReceiptsService.store`, sous le rôle applicatif, dans la même transaction que
// l'achat (CL094 sinon).
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import type { ReceiptsService } from '../../../src/receipts/receipts.service';
import { connect, OWNER_URL, withOwner } from '../../support/db';
import { createTestDevice } from '../../support/fake-device';
import type { TestPerson } from '../../support/fake-idp';
import {
  createMediaWorld,
  goLive,
  openCashSession,
  ownerRows,
  type MediaWorld,
} from '../../support/media-fixtures';

export interface Purchase {
  otherPaymentId: string;
  txId: string;
}

export interface ReceiptWorld {
  w: MediaWorld;
  eventId: string;
  cashier: TestPerson;
  supervisor: TestPerson;
  /** ORGANIZER_ADMIN d'un autre organisateur (donc d'un autre événement) du même prestataire. */
  otherOrganizerAdmin: TestPerson;
  /** OPERATOR_ADMIN du prestataire B. */
  otherOperatorAdmin: TestPerson;
  /**
   * Achat « Autre » de l'événement. `store` range la photo (achat à preuve `PHOTO`) ; sans lui,
   * l'achat porte les 4 derniers caractères d'une référence.
   */
  purchase(store?: { receipts: ReceiptsService; base64: string }): Promise<Purchase>;
}

export async function createReceiptWorld(): Promise<ReceiptWorld> {
  const w = await createMediaWorld();
  const eventId = randomUUID();
  let ledgerId = '';
  let walletId = '';
  let sessionId = '';
  let cashier!: TestPerson;
  let others!: Pick<ReceiptWorld, 'otherOrganizerAdmin' | 'otherOperatorAdmin'>;
  await withOwner(async (db) => {
    await db.query(
      `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone,
                          jurisdiction_id, funds_holder, issuer, funds_model, ends_at)
       SELECT $1, operator_id, organizer_id, 'Événement reçus', currency, timezone,
              jurisdiction_id, 'ORGANIZER', 'ORGANIZER', 'PLATFORM', clock_timestamp()
         FROM event WHERE id = $2`,
      [eventId, w.ids.eventA],
    );
    await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
    ledgerId = (await db.query('SELECT open_event_ledger($1) AS id', [eventId])).rows[0].id;
    await db.query('SELECT open_event_wallet($1)', [eventId]);
    walletId = (
      await db.query(
        `SELECT wallet_id AS id FROM account WHERE ledger_id = $1 AND purpose = 'WALLET_PAID'`,
        [ledgerId],
      )
    ).rows[0].id;
    await goLive(db, w.ops.a, eventId, w.operatorAdminA.userId);
    // CASHIER de cet événement : lui seul peut ouvrir sa caisse, et il ne lit pas les photos.
    cashier = await w.idp.createPerson(db, {
      operatorId: w.ops.a,
      roles: [{ role: 'CASHIER', scopeType: 'EVENT', scopeId: eventId }],
    });
    const device = await createTestDevice(db, { operatorId: w.ops.a, eventId, kind: 'TOPUP' });
    sessionId = (
      await openCashSession(db, {
        operatorId: w.ops.a,
        deviceId: device.deviceId,
        userId: cashier.userId,
      })
    ).sessionId;
    const otherOrganizer = randomUUID();
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
       VALUES ($1, 'ORGANIZER', $2, 'Organisateur C', 'SN')`,
      [otherOrganizer, w.ops.a],
    );
    others = {
      otherOrganizerAdmin: await w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: otherOrganizer }],
      }),
      otherOperatorAdmin: await w.idp.createPerson(db, {
        operatorId: w.ops.b,
        roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
      }),
    };
  });

  const purchase: ReceiptWorld['purchase'] = async (store) => {
    const client: Client = await connect(OWNER_URL);
    try {
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.operator_id', $1, true)`, [w.ops.a]);
      await client.query(`SELECT ensure_other_payment_account($1, 'WAVE')`, [ledgerId]);
      const amount = 500;
      const txId = (
        await client.query(
          `SELECT post_transaction($1, 'TOPUP_OTHER', $2, clock_timestamp(), 'ONLINE',
             (SELECT jsonb_agg(jsonb_build_object('account_id', a.id, 'amount', l.amount))
                FROM (VALUES ('A-AUTRE-WAVE', $3::bigint), ('C-CONVERSION', -$3::bigint),
                             ('C-CONVERSION', $3::bigint), (NULL, -$3::bigint)) AS l(code, amount)
                JOIN account a ON a.ledger_id = $1
                 AND (a.code = l.code OR (l.code IS NULL AND a.wallet_id = $4
                                          AND a.purpose = 'WALLET_PAID'))), $5) AS id`,
          [ledgerId, `receipt:${randomUUID()}`, amount, walletId, eventId],
        )
      ).rows[0].id as string;
      const otherPaymentId = (
        await client.query(
          `SELECT record_other_payment($1, $2, 'WAVE', $3, $4, $5, NULL, NULL, $6) AS id`,
          [
            txId,
            sessionId,
            amount,
            store ? 'PHOTO' : 'REFERENCE_SUFFIX',
            store ? null : 'AB12',
            cashier.userId,
          ],
        )
      ).rows[0].id as string;
      if (store) {
        // Même transaction que l'achat ; le rôle applicatif est celui de l'API.
        await client.query('SET LOCAL ROLE cashless_app');
        await store.receipts.store(client, otherPaymentId, w.ops.a, store.base64);
        await client.query('RESET ROLE');
      }
      await client.query('COMMIT');
      return { otherPaymentId, txId };
    } finally {
      await client.end();
    }
  };

  return {
    w,
    eventId,
    cashier,
    supervisor: w.supervisorA,
    ...others,
    purchase,
  };
}

/** Lignes d'audit des lectures d'une photo. */
export const receiptViews = (otherPaymentId: string) =>
  ownerRows<{ actor_id: string; actor_role: string; after: unknown; object_type: string }>(
    `SELECT actor_id, actor_role, object_type, after FROM audit_log
      WHERE action = 'RECEIPT_VIEWED' AND object_id = $1 ORDER BY seq`,
    [otherPaymentId],
  );
