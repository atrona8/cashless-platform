// Monde de test de la mission PE (WP04) : des caisses fermées à PLUSIEURS achats « Autre » Wave,
// écrits et fermés par les vraies routes, et les appels des trois opérations nouvelles.
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { openConformingLedger } from '../../support/conforming-ledger';
import { withOwner } from '../../support/db';
import { createTestDevice, FAKE_DEVICE_MARKER, type TestDevice } from '../../support/fake-device';
import type { TestPerson } from '../../support/fake-idp';
import { openCashSession, ownerRows as rows } from '../../support/media-fixtures';
import { createOtherPaymentWorld, type OtherPaymentWorld } from './other-payment-fixtures';

export const REASON = 'Paiement jamais reçu.';

export interface Line {
  id: string;
  txId: string;
  amount: number;
}
export interface Desk {
  id: string;
  purchases: Line[];
}

export async function createPeWorld() {
  const x: OtherPaymentWorld = await createOtherPaymentWorld();
  const { c } = x;
  const { w } = c;

  /** Caisse de `count` achats de `amount` sur un terminal neuf, ouverte. */
  const desk = async (count: number, amount = 100) => {
    const { device, id } = await withOwner(async (db) => {
      const device: TestDevice = await createTestDevice(db, {
        operatorId: w.ops.a,
        eventId: w.ids.eventA,
        kind: 'TOPUP',
      });
      const session = await openCashSession(db, {
        operatorId: w.ops.a,
        deviceId: device.deviceId,
        userId: w.cashierA.userId,
      });
      return { device, id: session.sessionId };
    });
    const media = await c.fresh(c.batches.plain);
    const activated = await c.activate(media);
    if (activated.status !== 201) throw new Error(`activation : ${activated.status}`);
    const purchases: Line[] = [];
    for (let n = 0; n < count; n += 1) {
      const res = await c.topup(c.otherBody(media, amount, {}), { device });
      if (res.status !== 201) throw new Error(`achat ${n} : ${res.status} ${res.body.code}`);
      purchases.push({ id: res.body.other_payment_id, txId: res.body.transaction_id, amount });
    }
    return { device, id, purchases };
  };

  /** Caisse fermée : `declared` en Wave au comptage. */
  const closedDesk = async (count: number, declared: number, amount = 100): Promise<Desk> => {
    const open = await desk(count, amount);
    const counted = await request(c.app.getHttpServer())
      .post(`/v1/cash-sessions/${open.id}/counts`)
      .set(open.device.headers)
      .set(FAKE_DEVICE_MARKER)
      .set(
        'X-Staff-Authorization',
        `Bearer ${await w.idp.staffToken(w.cashierA, open.device.deviceId)}`,
      )
      .set('Idempotency-Key', c.seqKey(open.device))
      .send({
        counted_amount: 0,
        counted_at: new Date().toISOString(),
        other_totals: [{ other_method: 'WAVE', amount: declared }],
      });
    if (counted.status >= 300) throw new Error(`comptage : ${counted.status} ${counted.text}`);
    const closed = await x.post(`/cash-sessions/${open.id}/close`, w.supervisorA, {});
    if (closed.status !== 200) throw new Error(`fermeture : ${closed.status} ${closed.text}`);
    return { id: open.id, purchases: open.purchases };
  };

  const base = () => `/ledgers/${w.ids.ledgerA}`;
  const requestGroup = (
    s: { id: string },
    who: TestPerson | null = w.operatorAdminA,
    body: object = {},
    key?: string,
  ) =>
    x.post(
      `${base()}/other-payment-losses/approval-requests`,
      who,
      { cash_session_id: s.id, other_method: 'WAVE', reason: REASON, ...body },
      key,
    );
  const requestCancel = (
    lossTxId: string,
    who: TestPerson | null = w.operatorAdminA,
    body: object = { reason: 'L’argent est arrivé.' },
    key?: string,
  ) =>
    x.post(
      `${base()}/other-payment-losses/${lossTxId}/cancellation/approval-requests`,
      who,
      body,
      key,
    );
  const losses = (who: TestPerson | null = w.operatorAdminA, query = '') =>
    x.get(`${base()}/other-payment-losses${query}`, who);
  const requestSimple = (line: Line, amount = line.amount) =>
    x.post(`${base()}/other-payments/${line.id}/loss/approval-requests`, w.operatorAdminA, {
      amount,
      reason: REASON,
    });

  /** Demande acceptée puis approuvée par l'autre personne ; rend la demande exécutée. */
  const execute = async (sent: Promise<request.Response>): Promise<request.Response['body']> => {
    const res = await sent;
    if (res.status !== 202) throw new Error(`demande : ${res.status} ${res.text}`);
    const approved = await x.approve(res.body.approval_request_id);
    if (approved.body.status !== 'EXECUTED') throw new Error(`approbation : ${approved.text}`);
    return approved.body;
  };

  const match = async (line: Line) => {
    const statement = await x.statementLine(line.amount);
    return x.match(statement, { transaction_id: line.txId });
  };

  const lossTx = async (line: Line) =>
    (
      await rows<{ t: string | null }>('SELECT loss_tx_id AS t FROM other_payment WHERE id = $1', [
        line.id,
      ])
    )[0]!.t;

  /** Charge du payeur des écarts (contrat du monde : l'organisateur). */
  const payer = () => x.balance('L-ORG-PERTES');

  /** Ce qui ne doit pas bouger quand rien ne s'écrit. */
  const written = async () =>
    (
      await rows<Record<string, string>>(
        `SELECT (SELECT count(*) FROM journal_transaction WHERE ledger_id = $1)::text AS tx,
                (SELECT count(*) FROM other_payment WHERE ledger_id = $1
                   AND loss_tx_id IS NOT NULL)::text AS lost,
                (SELECT count(*) FROM other_payment_group_loss
                  WHERE ledger_id = $1)::text AS groups,
                (SELECT count(*) FROM other_payment_loss_cancellation
                  WHERE ledger_id = $1)::text AS cancellations`,
        [w.ids.ledgerA],
      )
    )[0]!;

  const setEventStatus = (status: string) =>
    withOwner(async (db) => {
      await db.query('BEGIN');
      await db.query('SET LOCAL session_replication_role = replica');
      await db.query('UPDATE event SET status = $2 WHERE id = $1', [w.ids.eventA, status]);
      await db.query('COMMIT');
    });

  const unknown = () => randomUUID();

  /** Second grand livre d'événement du même partenaire et du même organisateur. */
  const otherLedger = () =>
    withOwner(async (db) => {
      const event = randomUUID();
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone,
                            jurisdiction_id, funds_holder)
         SELECT $2, operator_id, organizer_id, 'Événement voisin', currency, timezone,
                jurisdiction_id, funds_holder FROM event WHERE id = $1`,
        [w.ids.eventA, event],
      );
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.ops.a]);
      return (await openConformingLedger(db, event)).ledgerId;
    });

  return {
    x,
    desk,
    closedDesk,
    requestGroup,
    requestCancel,
    requestSimple,
    losses,
    execute,
    match,
    lossTx,
    payer,
    written,
    setEventStatus,
    unknown,
    otherLedger,
    close: () => x.close(),
  };
}

export type PeWorld = Awaited<ReturnType<typeof createPeWorld>>;
