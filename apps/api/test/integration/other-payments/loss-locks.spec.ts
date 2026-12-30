// Verrous de session des pertes « Autre » (mission PE, lot WP02 ; FR-011, NFR-001 ; ADR-477 ;
// migration 0168) : deux connexions `cashless_app` réelles, avec de vrais COMMIT. Pertes,
// annulations et rapprochements d'une même session s'attendent ; aucun ordre d'arrivée ne dépasse
// le reste imputable.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import request from 'supertest';
import { APP_URL, connect, withOwner } from '../../support/db';
import { createTestDevice, FAKE_DEVICE_MARKER, type TestDevice } from '../../support/fake-device';
import { ledgerIsSound, openCashSession, ownerRows as rows } from '../../support/media-fixtures';
import { createOtherPaymentWorld, type OtherPaymentWorld } from './other-payment-fixtures';

jest.setTimeout(300_000);

let x: OtherPaymentWorld;
let a: Client;
let b: Client;

beforeAll(async () => {
  x = await createOtherPaymentWorld();
  a = await connect(APP_URL);
  b = await connect(APP_URL);
});
afterAll(async () => {
  await a?.end();
  await b?.end();
  await x?.close();
});
afterEach(async () => {
  await a.query('ROLLBACK');
  await b.query('ROLLBACK');
});

interface Line {
  id: string;
  txId: string;
}
interface Session {
  id: string;
  purchases: Line[];
}

/** Une caisse fermée : achats Wave de 100 sur le même terminal, `declared` au comptage. */
async function closedSession(count: number, declared: number): Promise<Session> {
  const { c } = x;
  const { w } = c;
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
  const purchases: Line[] = [];
  for (let n = 0; n < count; n += 1) {
    const media = await c.fresh(c.batches.plain);
    expect((await c.activate(media)).status).toBe(201);
    const res = await c.topup(c.otherBody(media, 100, {}), { device });
    expect(res.status).toBe(201);
    purchases.push({ id: res.body.other_payment_id, txId: res.body.transaction_id });
  }
  const counted = await request(c.app.getHttpServer())
    .post(`/v1/cash-sessions/${id}/counts`)
    .set(device.headers)
    .set(FAKE_DEVICE_MARKER)
    .set('X-Staff-Authorization', `Bearer ${await w.idp.staffToken(w.cashierA, device.deviceId)}`)
    .set('Idempotency-Key', c.seqKey(device))
    .send({
      counted_amount: 0,
      counted_at: new Date().toISOString(),
      other_totals: [{ other_method: 'WAVE', amount: declared }],
    });
  expect(counted.status).toBeLessThan(300);
  expect((await x.post(`/cash-sessions/${id}/close`, w.supervisorA, {})).status).toBe(200);
  return { id, purchases };
}

const open = async (db: Client) => {
  await db.query('BEGIN');
  await db.query(`SELECT set_config('app.operator_id', $1, true)`, [x.c.w.ops.a]);
};
/** `OK` ou le SQLSTATE ; la transaction reste à valider ou annuler. */
const code = async (work: Promise<unknown>): Promise<string> =>
  work.then(
    () => 'OK',
    (error: { code: string }) => error.code,
  );
const commit = async (db: Client) => code(db.query('COMMIT'));

/** Attend que la connexion `db` attende un verrou (elle seule : la base peut être partagée). */
async function blocked(db: Client): Promise<void> {
  const pid = (db as unknown as { processID: number }).processID;
  for (let waited = 0; waited < 8000; waited += 20) {
    const [r] = await rows<{ n: number }>('SELECT cardinality(pg_blocking_pids($1)) AS n', [pid]);
    if (r!.n > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error('aucune attente de verrou');
}

const account = async (accountCode: string) =>
  (
    await rows<{ id: string }>('SELECT id FROM account WHERE ledger_id = $1 AND code = $2', [
      x.c.w.ids.ledgerA,
      accountCode,
    ])
  )[0]!.id;

async function post(
  db: Client,
  type: string,
  key: string,
  lines: Array<{ account_id: string; amount: number }>,
  reverses: string | null = null,
): Promise<string> {
  const { w } = x.c;
  const { rows: written } = await db.query<{ id: string }>(
    `SELECT post_transaction($1, $2, $3, clock_timestamp(), 'BACKOFFICE', $4::jsonb, $5, $6, $7,
                             $8) AS id`,
    [
      w.ids.ledgerA,
      type,
      key,
      JSON.stringify(lines),
      w.ids.eventA,
      reverses,
      w.operatorAdminA.userId,
      w.organizerAdminA.userId,
    ],
  );
  return written[0]!.id;
}
const lossLines = async (amount: number) => [
  { account_id: await account('L-ORG-PERTES'), amount },
  { account_id: await account('A-TRANSIT'), amount: -amount },
];

/** Perte simple comme l'exécution de l'API : verrou de la session, écriture, preuve. */
async function loss(db: Client, s: Session, purchase: Line, amount: number): Promise<void> {
  await db.query('SELECT other_payment_session_lock($1)', [s.id]);
  const tx = await post(db, 'ADJUSTMENT', `locks:${randomUUID()}`, await lossLines(amount));
  await db.query('SELECT record_other_payment_loss($1, $2)', [purchase.id, tx]);
}

async function approval(action: string, target: string, payload: object): Promise<string> {
  const { w } = x.c;
  return withOwner(async (db) => {
    const { rows: created } = await db.query<{ id: string }>(
      `INSERT INTO approval_request (operator_id, action, target_id, payload, requested_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [w.ops.a, action, target, JSON.stringify(payload), w.operatorAdminA.userId],
    );
    await db.query(
      `UPDATE approval_request SET status = 'APPROVED', decided_by = $2,
              decided_at = clock_timestamp() WHERE id = $1`,
      [created[0]!.id, w.organizerAdminA.userId],
    );
    return created[0]!.id;
  });
}

const groupApproval = (s: Session, amount: number) =>
  approval('OTHER_PAYMENT_GROUP_LOSS', s.id, {
    cash_session_id: s.id,
    other_method: 'WAVE',
    amount,
    other_payment_ids: s.purchases.map((p) => p.id).sort(),
    reason: 'Jamais reçus.',
    scope_type: 'EVENT',
    scope_id: x.c.w.ids.eventA,
  });

async function groupLoss(db: Client, s: Session, id: string, amount: number): Promise<void> {
  await db.query('SELECT other_payment_session_lock($1)', [s.id]);
  const tx = await post(
    db,
    'ADJUSTMENT',
    `other-payment-group-loss:${id}`,
    await lossLines(amount),
  );
  await db.query('SELECT record_other_payment_group_loss($1, $2)', [id, tx]);
}

const lossTx = async (purchase: Line) =>
  (
    await rows<{ t: string | null }>('SELECT loss_tx_id AS t FROM other_payment WHERE id = $1', [
      purchase.id,
    ])
  )[0]!.t;

const cancelApproval = async (txId: string, amount: number) =>
  approval('OTHER_PAYMENT_LOSS_CANCELLATION', txId, {
    loss_transaction_id: txId,
    amount,
    reason: 'Argent arrivé.',
    scope_type: 'EVENT',
    scope_id: x.c.w.ids.eventA,
  });

async function beginCancel(db: Client, s: Session, approvalId: string): Promise<string> {
  await db.query('SELECT other_payment_session_lock($1)', [s.id]);
  const { rows: r } = await db.query<{ id: string }>(
    'SELECT begin_other_payment_loss_cancellation($1) AS id',
    [approvalId],
  );
  return r[0]!.id;
}
async function finishCancel(db: Client, cancellation: string, txId: string): Promise<void> {
  const original = await rows<{ account_id: string; amount: string }>(
    'SELECT account_id, amount::text FROM posting WHERE transaction_id = $1',
    [txId],
  );
  const reversal = await post(
    db,
    'REVERSAL',
    `other-payment-loss-cancellation:${cancellation}`,
    original.map((l) => ({ account_id: l.account_id, amount: -Number(l.amount) })),
    txId,
  );
  await db.query('SELECT finish_other_payment_loss_cancellation($1, $2)', [cancellation, reversal]);
}

const match = async (db: Client, line: string, purchase: Line) =>
  db.query('SELECT match_statement_line($1::bigint, $2::uuid, NULL, $3::uuid)', [
    line,
    purchase.txId,
    x.c.w.operatorAdminA.userId,
  ]);

/** Invariants après chaque course : reste jamais dépassé, rien à la fois rapproché et en perte. */
async function sound(s: Session): Promise<void> {
  const [r] = await rows<{ over: boolean; both: number }>(
    `SELECT (SELECT coalesce(-sum(p.amount), 0) FROM posting p
               JOIN account a ON a.id = p.account_id AND a.code = 'A-TRANSIT'
              WHERE p.transaction_id IN (SELECT loss_tx_id FROM other_payment
                                          WHERE cash_session_id = $1))
            > greatest(0, (SELECT least(declared_amount, 1000000) FROM cash_session_other_count
                            WHERE cash_session_id = $1 ORDER BY count_no DESC LIMIT 1)
              - (SELECT coalesce(sum(o.amount), 0) FROM other_payment o
                  WHERE o.cash_session_id = $1 AND EXISTS (
                    SELECT 1 FROM external_statement_line l
                     WHERE l.matched_tx_id = o.tx_id))) AS over,
            (SELECT count(*)::int FROM other_payment o
              WHERE o.cash_session_id = $1 AND o.loss_tx_id IS NOT NULL AND EXISTS (
                SELECT 1 FROM external_statement_line l WHERE l.matched_tx_id = o.tx_id)) AS both`,
    [s.id],
  );
  expect(r).toEqual({ over: false, both: 0 });
  // Ce grand livre seul : d'autres suites montent des écritures déséquilibrées dans la même base.
  expect(await ledgerIsSound(x.c.w.ids.ledgerA)).toEqual({ unbalanced: 0, drift: 0 });
}

describe('perte contre rapprochement', () => {
  it('perte d’abord : le rapprochement du même achat attend puis est refusé', async () => {
    const s = await closedSession(1, 100);
    const line = await x.statementLine(100);
    await open(a);
    await loss(a, s, s.purchases[0]!, 100);
    await open(b);
    const second = code(match(b, line, s.purchases[0]!));
    await blocked(b);
    expect(await commit(a)).toBe('OK');
    expect(await second).toBe('CL082');
    await sound(s);
  });

  it('rapprochement d’abord : la perte attend, puis respecte le reste recalculé', async () => {
    const s = await closedSession(2, 150);
    const [first, other] = s.purchases;
    const line = await x.statementLine(100);
    await open(b);
    await match(b, line, other!);
    await open(a);
    const waiting = code(loss(a, s, first!, 100));
    await blocked(a);
    expect(await commit(b)).toBe('OK');
    expect(await waiting).toBe('CL082');
    await a.query('ROLLBACK');
    await open(a);
    await loss(a, s, first!, 50);
    expect(await commit(a)).toBe('OK');
    await sound(s);
  });
});

describe('perte groupée contre perte simple', () => {
  it('la groupée d’abord : la perte simple attend puis trouve l’achat soldé', async () => {
    const s = await closedSession(2, 100);
    const id = await groupApproval(s, 100);
    await open(a);
    await groupLoss(a, s, id, 100);
    await open(b);
    const second = code(loss(b, s, s.purchases[0]!, 100));
    await blocked(b);
    expect(await commit(a)).toBe('OK');
    expect(await second).toBe('CL082');
    await sound(s);
  });

  it('la simple d’abord (aucun manque) : la groupée attend puis est refusée', async () => {
    const s = await closedSession(2, 200);
    const id = await groupApproval(s, 200);
    await open(b);
    await loss(b, s, s.purchases[0]!, 100);
    await open(a);
    const second = code(groupLoss(a, s, id, 200));
    await blocked(a);
    expect(await commit(b)).toBe('OK');
    expect(await second).toBe('CL082');
    await sound(s);
  });
});

describe('annulation', () => {
  const lost = async (s: Session) => {
    const id = await groupApproval(s, 100);
    await open(a);
    await groupLoss(a, s, id, 100);
    expect(await commit(a)).toBe('OK');
    return (await lossTx(s.purchases[0]!))!;
  };

  it('une preuve laissée ouverte fait échouer le COMMIT, sans rien écrire', async () => {
    const s = await closedSession(2, 100);
    const txId = await lost(s);
    const id = await cancelApproval(txId, 100);
    await open(a);
    await beginCancel(a, s, id);
    expect(await commit(a)).toBe('CL001');
    expect(await lossTx(s.purchases[0]!)).toBe(txId);
  });

  it('contre un rapprochement : il attend l’annulation, puis passe', async () => {
    const s = await closedSession(2, 100);
    const txId = await lost(s);
    const id = await cancelApproval(txId, 100);
    const line = await x.statementLine(100);
    await open(a);
    const cancellation = await beginCancel(a, s, id);
    await open(b);
    const second = code(match(b, line, s.purchases[0]!));
    await blocked(b);
    await finishCancel(a, cancellation, txId);
    expect(await commit(a)).toBe('OK');
    expect(await second).toBe('OK');
    expect(await commit(b)).toBe('OK');
    await sound(s);
  });

  it('deux annulations : la seconde attend puis trouve la perte déjà annulée', async () => {
    const s = await closedSession(2, 100);
    const txId = await lost(s);
    const first = await cancelApproval(txId, 100);
    const other = await cancelApproval(txId, 100);
    await open(a);
    const cancellation = await beginCancel(a, s, first);
    await open(b);
    const second = code(beginCancel(b, s, other));
    await blocked(b);
    await finishCancel(a, cancellation, txId);
    expect(await commit(a)).toBe('OK');
    expect(await second).toBe('CL035');
    await sound(s);
  });

  it('une preuve validée ne rouvre rien dans une transaction suivante', async () => {
    const s = await closedSession(2, 100);
    const txId = await lost(s);
    const id = await cancelApproval(txId, 100);
    await open(a);
    await finishCancel(a, await beginCancel(a, s, id), txId);
    expect(await commit(a)).toBe('OK');
    await open(b);
    expect(
      await code(post(b, 'REVERSAL', `locks:${randomUUID()}`, await lossLines(-100), txId)),
    ).toBe('CL001');
  });
});

describe('écriture d’une autre transaction', () => {
  it('une écriture déjà validée ne devient pas la perte d’un achat (CL001)', async () => {
    const s = await closedSession(1, 100);
    const txId = await x.command('ADJUSTMENT', {
      payload: { kind: 'OTHER_PAYMENT_LOSS', amount: 100n },
      metadata: { reason: 'Écriture directe de test.' },
    });
    await open(a);
    expect(
      await code(a.query('SELECT record_other_payment_loss($1, $2)', [s.purchases[0]!.id, txId])),
    ).toBe('CL001');
    expect(await lossTx(s.purchases[0]!)).toBeNull();
  });

  it('une écriture déjà validée ne devient pas une perte groupée (CL001)', async () => {
    const s = await closedSession(2, 100);
    const id = await groupApproval(s, 100);
    const txId = await x.command('ADJUSTMENT', {
      payload: { kind: 'OTHER_PAYMENT_LOSS', amount: 100n },
      metadata: { reason: 'Écriture directe de test.' },
      idempotencyKey: `other-payment-group-loss:${id}`,
      createdBy: x.c.w.operatorAdminA.userId,
    });
    await open(a);
    expect(await code(a.query('SELECT record_other_payment_group_loss($1, $2)', [id, txId]))).toBe(
      'CL001',
    );
  });
});

describe('preuve d’annulation d’une transaction antérieure', () => {
  it('ne permet pas de retirer une nouvelle échéance de photo, même au propriétaire', async () => {
    const s = await closedSession(2, 100);
    const id = await groupApproval(s, 100);
    await open(a);
    await groupLoss(a, s, id, 100);
    expect(await commit(a)).toBe('OK');
    const txId = (await lossTx(s.purchases[0]!))!;
    const cancellation = await cancelApproval(txId, 100);
    await open(a);
    await finishCancel(a, await beginCancel(a, s, cancellation), txId);
    expect(await commit(a)).toBe('OK');
    const attempt = withOwner(async (db) => {
      const key = `receipts/${randomUUID()}`;
      await db.query(
        `INSERT INTO receipt_upload (object_key, operator_id, linked_at)
         VALUES ($1, $2, clock_timestamp())`,
        [key, x.c.w.ops.a],
      );
      await db.query(
        `INSERT INTO receipt_photo (other_payment_id, operator_id, object_key, cipher_sha256, kid,
                                    media_type, size_bytes, sha256, purge_after)
         VALUES ($1, $2, $3, repeat('c', 64), 'k1', 'image/png', 4, repeat('a', 64),
                 clock_timestamp() + interval '90 days')`,
        [s.purchases[0]!.id, x.c.w.ops.a, key],
      );
      await db.query('UPDATE receipt_photo SET purge_after = NULL WHERE other_payment_id = $1', [
        s.purchases[0]!.id,
      ]);
    });
    await expect(attempt).rejects.toMatchObject({ code: 'CL001' });
  });
});

describe('deux transactions sur deux sessions en ordre inverse', () => {
  it('les rapprochements partagent le verrou : ni attente ni interblocage', async () => {
    const s1 = await closedSession(2, 200);
    const s2 = await closedSession(2, 200);
    const lines: string[] = [];
    for (let n = 0; n < 4; n += 1) lines.push(await x.statementLine(100));
    await open(a);
    await open(b);
    await match(a, lines[0]!, s1.purchases[0]!);
    await match(b, lines[1]!, s2.purchases[0]!);
    expect(await code(match(a, lines[2]!, s2.purchases[1]!))).toBe('OK');
    expect(await code(match(b, lines[3]!, s1.purchases[1]!))).toBe('OK');
    expect(await commit(a)).toBe('OK');
    expect(await commit(b)).toBe('OK');
    await sound(s1);
    await sound(s2);
  });
});
