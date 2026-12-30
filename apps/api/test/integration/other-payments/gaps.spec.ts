// Intégration : `listOtherPaymentGaps` et les refus du rapprochement d'un achat « Autre » (mission
// RS, WP10 ; FR-113, FR-114 ; ADR-351).
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { contractViolations } from '../../support/contract-schema';
import { withOwner } from '../../support/db';
import type { TestPerson } from '../../support/fake-idp';
import { ownerRows as rows } from '../../support/media-fixtures';
import {
  createOtherPaymentWorld,
  type OtherPaymentWorld,
  type Purchase,
} from './other-payment-fixtures';

jest.setTimeout(300_000);

let x: OtherPaymentWorld;
let strangerOrganizer: TestPerson;
let otherOperatorAdmin: TestPerson;

beforeAll(async () => {
  x = await createOtherPaymentWorld();
  const { w } = x.c;
  await withOwner(async (db) => {
    const organizer = randomUUID();
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
       VALUES ($1, 'ORGANIZER', $2, 'Organisateur voisin', 'SN')`,
      [organizer, w.ops.a],
    );
    strangerOrganizer = await w.idp.createPerson(db, {
      operatorId: w.ops.a,
      roles: [{ role: 'ORGANIZER_ADMIN', scopeType: 'ORGANIZER', scopeId: organizer }],
    });
    otherOperatorAdmin = await w.idp.createPerson(db, {
      operatorId: w.ops.b,
      roles: [{ role: 'OPERATOR_ADMIN', scopeType: 'OPERATOR', scopeId: w.ops.b }],
    });
  });
});
afterAll(async () => {
  await x?.close();
});

const ids = async (query = '') =>
  (await x.gaps(x.c.w.operatorAdminA, query)).body.data.map(
    (g: { other_payment_id: string }) => g.other_payment_id,
  );
const matched = async (purchase: Purchase) => {
  const line = await x.statementLine(purchase.amount);
  const res = await x.match(line, { transaction_id: purchase.txId });
  expect(res.status).toBe(200);
};

describe('liste des achats sans ligne de relevé', () => {
  let open: Purchase;
  let reconciled: Purchase;

  it('rapproché, contre-passé et en perte sortent ; l’achat sans issue reste', async () => {
    open = await x.buy(3000);
    reconciled = await x.buy(3100);
    const reversed = await x.buy(3200);
    const lost = await x.buy(3300);
    expect(await ids()).toEqual([lost.id, reversed.id, reconciled.id, open.id]);

    await matched(reconciled);
    expect(await ids()).toEqual([lost.id, reversed.id, open.id]);
    await x.command('REVERSAL', {
      source: 'ONLINE',
      reversesId: reversed.txId,
      approvedBy: undefined,
      payload: {},
    });
    await x.closeSession(lost);
    const asked = await x.requestLoss(lost);
    expect(asked.status).toBe(202);
    // Une demande en attente ne sort pas l'achat de la liste.
    expect(await ids()).toEqual([lost.id, open.id]);
    expect((await x.approve(asked.body.approval_request_id)).body.status).toBe('EXECUTED');
    expect(await ids()).toEqual([open.id]);
  });

  it('champs du contrat seulement, aucune donnée de la preuve', async () => {
    const proven = await x.buy(20_000);
    const res = await x.gaps(x.c.w.organizerAdminA);
    expect(res.status).toBe(200);
    const [gap] = res.body.data;
    expect(contractViolations('OtherPaymentGap', gap)).toEqual([]);
    expect(Object.keys(gap).sort()).toEqual(
      [
        'amount',
        'cash_session_id',
        'created_at',
        'ledger_id',
        // ADR-477 (point 6) : la voie de perte possible, calculée par le serveur.
        'loss_max_amount',
        'loss_mode',
        'remaining_count',
        'other_method',
        'other_payment_id',
        'tx_id',
      ].sort(),
    );
    expect(gap).toMatchObject({
      other_payment_id: proven.id,
      tx_id: proven.txId,
      amount: 20_000,
      other_method: 'WAVE',
      cash_session_id: proven.sessionId,
    });
    expect(JSON.stringify(res.body)).not.toContain('7K2P');
  });

  it('une ligne rapprochée à une anomalie ne rapproche pas l’achat', async () => {
    const line = await x.statementLine(open.amount);
    const anomaly = randomUUID();
    await rows(
      `INSERT INTO anomaly (id, operator_id, ledger_id, kind, amount, status)
       VALUES ($1, $2, $3, 'PSP_MISMATCH', $4, 'OPEN')`,
      [anomaly, x.c.w.ops.a, x.c.w.ids.ledgerA, open.amount],
    );
    expect((await x.match(line, { anomaly_id: anomaly })).status).toBe(200);
    expect(await ids()).toContain(open.id);
  });

  it('pagination par curseur : ni doublon ni trou', async () => {
    await x.buy(100);
    await x.buy(200);
    await x.buy(300);
    const all = await ids();
    expect(all.length).toBeGreaterThanOrEqual(5);
    const seen: string[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < 10; page++) {
      const res: {
        body: {
          data: { other_payment_id: string }[];
          next_cursor: string | null;
          has_more: boolean;
        };
      } = await x.gaps(x.c.w.operatorAdminA, `?limit=2${cursor ? `&cursor=${cursor}` : ''}`);
      seen.push(...res.body.data.map((g) => g.other_payment_id));
      cursor = res.body.next_cursor;
      expect(res.body.has_more).toBe(cursor !== null);
      if (!cursor) break;
    }
    expect(seen).toEqual(all);
  });

  it('curseur falsifié : 422 ; limite hors bornes : 400', async () => {
    const forged = Buffer.from('{"t":"hier","i":"x"}').toString('base64url');
    for (const cursor of ['pas-un-curseur', forged])
      expect((await x.gaps(x.c.w.operatorAdminA, `?cursor=${cursor}`)).status).toBe(422);
    expect((await x.gaps(x.c.w.operatorAdminA, '?limit=201')).status).toBe(400);
    // Dates que JavaScript lit et que la base refuse : 422, jamais 500.
    for (const t of ['1', '2026', '2026-02-30 10:00:00+00', '2026-12-22 25:00:00+00']) {
      const c = Buffer.from(JSON.stringify({ t, i: randomUUID() })).toString('base64url');
      expect([t, (await x.gaps(x.c.w.operatorAdminA, `?cursor=${c}`)).status]).toEqual([t, 422]);
    }
  });

  it('rôles de caisse : 403 ; sans jeton : 401 ; hors portée : 404', async () => {
    const { w } = x.c;
    for (const who of [w.cashierA, w.supervisorA]) expect((await x.gaps(who)).status).toBe(403);
    expect((await x.gaps(null)).status).toBe(401);
    for (const who of [strangerOrganizer, otherOperatorAdmin])
      expect((await x.gaps(who)).status).toBe(404);
    const unknown = await x.get(`/ledgers/${randomUUID()}/other-payments/gaps`, w.operatorAdminA);
    expect(unknown.status).toBe(404);
  });
});

describe('rapprochement refusé par la base (CL047)', () => {
  it.each([
    ['montant différent', 1],
    ['sens différent', -2 * 4000],
  ])('%s : 422 VALIDATION_FAILED, l’achat reste en écart', async (_name, delta) => {
    const purchase = await x.buy(4000);
    const line = await x.statementLine(purchase.amount + delta);
    const res = await x.match(line, { transaction_id: purchase.txId });
    expect([res.status, res.body.code]).toEqual([422, 'VALIDATION_FAILED']);
    expect(await ids()).toContain(purchase.id);
  });

  it('seconde ligne sur le même achat : 422', async () => {
    const purchase = await x.buy(4100);
    await matched(purchase);
    const second = await x.statementLine(purchase.amount);
    const res = await x.match(second, { transaction_id: purchase.txId });
    expect([res.status, res.body.code]).toEqual([422, 'VALIDATION_FAILED']);
  });
});

describe('achat passé en perte : jamais rapproché (ADR-420 point 3)', () => {
  const lose = async (amount: number): Promise<Purchase> => {
    const purchase = await x.buy(amount);
    await x.closeSession(purchase);
    const asked = await x.requestLoss(purchase);
    expect(asked.status).toBe(202);
    expect((await x.approve(asked.body.approval_request_id)).body.status).toBe('EXECUTED');
    return purchase;
  };
  const target = async (line: string) =>
    (
      await rows<{ t: string | null }>(
        'SELECT matched_tx_id AS t FROM external_statement_line WHERE id = $1',
        [line],
      )
    )[0]!.t;

  it('à la main : 409 CONFLICT_STATE, la ligne reste non rapprochée', async () => {
    const purchase = await lose(4200);
    const line = await x.statementLine(4200);
    const res = await x.match(line, { transaction_id: purchase.txId });
    expect([res.status, res.body.code]).toEqual([409, 'CONFLICT_STATE']);
    expect(await target(line)).toBeNull();
  });

  it('à l’import : le relevé entre, la ligne reste non rapprochée', async () => {
    const purchase = await lose(4300);
    const [account] = await rows<{ id: string }>(
      `SELECT id FROM account WHERE ledger_id = $1 AND code = 'A-AUTRE-WAVE'`,
      [x.c.w.ids.ledgerA],
    );
    const ref = randomUUID();
    const { w } = x.c;
    const res = await request(x.c.app.getHttpServer())
      .post(
        `/v1/ledgers/${w.ids.ledgerA}/accounts/${account!.id}/statements` +
          `?source=wave&statement_date=2026-01-31&closing_balance=${purchase.amount}`,
      )
      .set('Authorization', `Bearer ${w.operatorAdminA.token}`)
      .set('Idempotency-Key', randomUUID())
      .set('Content-Type', 'text/csv')
      .send(
        `external_ref;value_date;amount;currency\r\n${ref};2026-01-10;${purchase.amount};XOF\r\n`,
      );
    expect([res.status, res.body.lines_created, res.body.lines_matched]).toEqual([201, 1, 0]);
    const [line] = await rows<{ t: string | null }>(
      'SELECT matched_tx_id AS t FROM external_statement_line WHERE external_ref = $1',
      [ref],
    );
    expect(line!.t).toBeNull();
  });
});

describe('autre grand livre du même prestataire', () => {
  it('liste vide : les achats d’un événement ne sortent pas chez un autre', async () => {
    const event = randomUUID();
    const ledger = await withOwner(async (db) => {
      await db.query(
        `INSERT INTO event (id, operator_id, organizer_id, name, currency, timezone,
                            jurisdiction_id, funds_holder)
         SELECT $1, operator_id, organizer_id, 'Événement sans achat', currency, timezone,
                jurisdiction_id, funds_holder FROM event WHERE id = $2`,
        [event, x.c.w.ids.eventA],
      );
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [x.c.w.ops.a]);
      const opened = await db.query<{ id: string }>('SELECT open_event_ledger($1) AS id', [event]);
      return opened.rows[0]!.id;
    });
    const res = await x.get(`/ledgers/${ledger}/other-payments/gaps`, x.c.w.operatorAdminA);
    expect([res.status, res.body.data]).toEqual([200, []]);
  });
});
