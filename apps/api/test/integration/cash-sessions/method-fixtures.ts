// Caisses à moyens « Autre » (mission RS, WP09) : monde `PLATFORM` de WP08 (achats réels par
// l'API), une session neuve sur un terminal neuf par essai, comptage, lecture et fermeture par les
// routes. Écritures directes en base : amorçage et lectures seulement.
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createCashWorld, type CashWorld } from '../../support/cash-fixtures';
import { withOwner } from '../../support/db';
import { createTestDevice, FAKE_DEVICE_MARKER, type TestDevice } from '../../support/fake-device';
import type { TestPerson } from '../../support/fake-idp';
import { openCashSession, ownerRows, type SeededMedia } from '../../support/media-fixtures';

export interface Desk {
  device: TestDevice;
  id: string;
  /** Code de la caisse (`A-CAISSE-<série>`). */
  code: string;
  opener: TestPerson;
}

export interface MethodWorld {
  c: CashWorld;
  cashier2: TestPerson;
  supervisor2: TestPerson;
  /** Bracelet activé, réutilisé par les achats. */
  media: SeededMedia;
  desk(opener?: TestPerson): Promise<Desk>;
  /** Achat réel (`createDeskTopup`) : `method` null pour des espèces. Rend la transaction. */
  sell(desk: Desk, amount: number, method: string | null): Promise<string>;
  count(
    desk: Desk,
    counted: number,
    others?: unknown,
    who?: TestPerson,
    key?: string,
  ): Promise<request.Response>;
  close(desk: Desk | string, who?: TestPerson, key?: string): Promise<request.Response>;
  get(path: string, who: TestPerson): Promise<request.Response>;
  post(path: string, who: TestPerson, body?: object): Promise<request.Response>;
  lines(txId: string): Promise<Record<string, number>>;
  balance(code: string): Promise<number>;
  declared(
    sessionId: string,
  ): Promise<{ count_no: number; other_method: string; amount: string }[]>;
  session(sessionId: string): Promise<{ status: string; close_tx_id: string | null }>;
  closes(sessionId: string): Promise<number>;
  /** NFR-001 : journal équilibré, soldes en cache justes, couverture de l'émission sans écart. */
  invariants(): Promise<void>;
}

export const other = (other_method: string, amount: number) => ({ other_method, amount });

export async function createMethodWorld(): Promise<MethodWorld> {
  const c = await createCashWorld({ fundsModel: 'PLATFORM' });
  const { w, app } = c;
  const [cashier2, supervisor2] = await withOwner(async (db) => {
    const person = (role: 'CASHIER' | 'SUPERVISOR') =>
      w.idp.createPerson(db, {
        operatorId: w.ops.a,
        roles: [{ role, scopeType: 'EVENT', scopeId: w.ids.eventA }],
      });
    return [await person('CASHIER'), await person('SUPERVISOR')];
  });
  const media = await c.fresh(c.batches.plain);
  if ((await c.activate(media)).status !== 201) throw new Error('activation refusée');
  const http = () => request(app.getHttpServer());
  const staff = async (d: TestDevice, who: TestPerson) =>
    `Bearer ${await w.idp.staffToken(who, d.deviceId)}`;
  const post = (path: string, who: TestPerson, body: object = {}, key: string = randomUUID()) =>
    http()
      .post(`/v1${path}`)
      .set('Authorization', `Bearer ${who.token}`)
      .set('Idempotency-Key', key)
      .send(body);
  const sum = async (code: string) =>
    Number(
      (
        await ownerRows<{ b: string }>(
          `SELECT coalesce(sum(p.amount), 0)::text AS b
             FROM posting p JOIN account a ON a.id = p.account_id
            WHERE a.ledger_id = $1 AND a.code = $2`,
          [w.ids.ledgerA, code],
        )
      )[0]!.b,
    );
  return {
    c,
    cashier2,
    supervisor2,
    media,
    async desk(opener = w.cashierA) {
      return withOwner(async (db) => {
        const device = await createTestDevice(db, {
          operatorId: w.ops.a,
          eventId: w.ids.eventA,
          kind: 'TOPUP',
        });
        const session = await openCashSession(db, {
          operatorId: w.ops.a,
          deviceId: device.deviceId,
          userId: opener.userId,
        });
        return { device, id: session.sessionId, code: session.code, opener };
      });
    },
    async sell(desk, amount, method) {
      const body = method
        ? c.otherBody(media, amount, { other_method: method })
        : c.topupBody(media, amount);
      const res = await c.topup(body, { device: desk.device, person: desk.opener });
      if (res.status !== 201) throw new Error(`achat refusé : ${res.status} ${res.text}`);
      return String(res.body.transaction_id);
    },
    async count(desk, counted, others, who = desk.opener, key = c.seqKey(desk.device)) {
      return http()
        .post(`/v1/cash-sessions/${desk.id}/counts`)
        .set(desk.device.headers)
        .set(FAKE_DEVICE_MARKER)
        .set('X-Staff-Authorization', await staff(desk.device, who))
        .set('Idempotency-Key', key)
        .send({
          counted_amount: counted,
          counted_at: '2026-12-22T10:00:00Z',
          ...(others === undefined ? {} : { other_totals: others }),
        });
    },
    async close(desk, who = w.supervisorA, key) {
      const id = typeof desk === 'string' ? desk : desk.id;
      return post(`/cash-sessions/${id}/close`, who, {}, key);
    },
    async get(path, who) {
      return http().get(`/v1${path}`).set('Authorization', `Bearer ${who.token}`);
    },
    async post(path, who, body) {
      return post(path, who, body);
    },
    async lines(txId) {
      const rows = await ownerRows<{ code: string; amount: string }>(
        `SELECT a.code, sum(p.amount)::text AS amount
           FROM posting p JOIN account a ON a.id = p.account_id
          WHERE p.transaction_id = $1 GROUP BY a.code`,
        [txId],
      );
      return Object.fromEntries(rows.map((r) => [r.code, Number(r.amount)]));
    },
    balance: sum,
    declared: (sessionId) =>
      ownerRows(
        `SELECT count_no, other_method, declared_amount::text AS amount
           FROM cash_session_other_count
          WHERE cash_session_id = $1 ORDER BY count_no, other_method`,
        [sessionId],
      ),
    session: (sessionId) =>
      ownerRows<{ status: string; close_tx_id: string | null }>(
        'SELECT status, close_tx_id FROM cash_session WHERE cash_session_id = $1',
        [sessionId],
      ).then((r) => r[0]!),
    closes: (sessionId) =>
      ownerRows<{ n: number }>(
        `SELECT count(*)::int AS n FROM journal_transaction
          WHERE ledger_id = $1 AND idempotency_key = $2`,
        [w.ids.ledgerA, `cash-close:${sessionId}`],
      ).then((r) => r[0]!.n),
    async invariants() {
      const [r] = await ownerRows<{ journal: string; cache: number; gap: string }>(
        `SELECT (SELECT coalesce(sum(p.amount), 0)::text FROM posting p
                   JOIN journal_transaction t ON t.id = p.transaction_id
                  WHERE t.ledger_id = $1) AS journal,
                (SELECT count(*)::int FROM account a JOIN account_balance b ON b.account_id = a.id
                  WHERE a.ledger_id = $1 AND NOT a.hot
                    AND b.balance <> (SELECT coalesce(sum(p.amount), 0) FROM posting p
                                       WHERE p.account_id = a.id)) AS cache,
                (SELECT gap::text FROM issuance_coverage WHERE ledger_id = $1) AS gap`,
        [w.ids.ledgerA],
      );
      expect(r).toEqual({ journal: '0', cache: 0, gap: '0' });
    },
  };
}
