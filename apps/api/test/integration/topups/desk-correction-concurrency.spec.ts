// Intégration : `correctDeskTopup` sous concurrence (mission RE, WP04 ; NFR-001, NFR-003) — corrections et ventes
// simultanées sur un portefeuille, course contre la fermeture de caisse, contre un changement de statut de
// l'événement et contre le passage de l'autorité de débit ; mesure p95 avec 50 terminaux. Lancée seule, en série.
import 'reflect-metadata';
import os from 'node:os';
import type { Client } from 'pg';
import request from 'supertest';
import { openCashSession as openSession, ownerRows as rows } from '../../support/media-fixtures';
import {
  createCorrectionWorld,
  type CorrectionWorld,
} from '../../support/desk-correction-fixtures';
import { connect, OWNER_URL, withOwner } from '../../support/db';
import { createTestDevice, type TestDevice } from '../../support/fake-device';
import { ledgerIsSound, tapBody, type SeededMedia } from '../../support/media-fixtures';
import type { CashSession } from '../../support/cash-fixtures';

jest.setTimeout(600_000);

let x: CorrectionWorld;

beforeAll(async () => {
  x = await createCorrectionWorld();
});
afterAll(async () => {
  await x.c.close();
});
afterEach(async () => {
  expect(await ledgerIsSound(x.c.w.ids.ledgerA)).toEqual({ unbalanced: 0, drift: 0 });
});

interface Desk {
  device: TestDevice;
  session: CashSession;
}

async function desk(): Promise<Desk> {
  return withOwner(async (db) => {
    const { w } = x.c;
    const device = await createTestDevice(db, {
      operatorId: w.ops.a,
      eventId: w.ids.eventA,
      kind: 'TOPUP',
    });
    const session = await openSession(db, {
      operatorId: w.ops.a,
      deviceId: device.deviceId,
      userId: w.cashierA.userId,
    });
    return { device, session };
  });
}

/** Lecture enregistrée d'avance : les demandes simultanées citent `tap_id`, sans course sur le compteur. */
async function registerTap(d: Desk, media: SeededMedia): Promise<number> {
  const { app, next } = x.c;
  const res = await request(app.getHttpServer())
    .post('/v1/taps')
    .set(d.device.headers)
    .send(tapBody(media, next()));
  if (res.body.result !== 'OK') throw new Error(`lecture : ${res.status} ${res.body.result}`);
  return Number(res.body.tap_id);
}

/** Corps, jeton et clé préparés : seul l'appel reste à lancer. */
async function prepared(d: Desk, media: SeededMedia, txId: string, amount: number | null) {
  const tapId = await registerTap(d, media);
  const body = x.body(media, amount, {
    tap: undefined,
    tap_id: tapId,
    cash_session_id: d.session.sessionId,
  });
  const approval = await x.approve(txId, body, { device: d.device });
  const key = x.c.seqKey(d.device);
  return () => x.correct(txId, body, { device: d.device, approval, key });
}

/** Attend qu'une session de l'API (ou du propriétaire) attende un verrou. */
async function waiting(count: number): Promise<void> {
  for (let waited = 0; waited < 8000; waited += 20) {
    const [r] = await rows<{ n: number }>(
      `SELECT count(*)::int AS n FROM pg_stat_activity
        WHERE datname = current_database() AND wait_event_type = 'Lock'`,
    );
    if (r!.n >= count) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`moins de ${count} attente(s) de verrou`);
}

async function holder<T>(fn: (db: Client) => Promise<T>): Promise<T> {
  const db = await connect(OWNER_URL);
  try {
    await db.query('BEGIN');
    await db.query(`SELECT set_config('app.operator_id', $1, true)`, [x.c.w.ops.a]);
    return await fn(db);
  } finally {
    await db.query('ROLLBACK').catch(() => undefined);
    await db.end();
  }
}

const reversedTwice = async () =>
  rows(
    `SELECT reverses_id FROM journal_transaction WHERE ledger_id = $1 AND reverses_id IS NOT NULL
      GROUP BY reverses_id HAVING count(*) > 1`,
    [x.c.w.ids.ledgerA],
  );

it('100 corrections et ventes simultanées sur un portefeuille : ni négatif ni double', async () => {
  const media = await x.c.fresh(x.c.batches.plain);
  await x.c.activate(media);
  // 10 recharges de 1 000, chacune sur son guichet ; chacune visée 5 fois.
  const recharges: { d: Desk; txId: string; walletId: string }[] = [];
  for (let i = 0; i < 10; i += 1) {
    const d = await desk();
    const res = await x.c.topup(x.c.topupBody(media, 1000), { device: d.device });
    expect(res.status).toBe(201);
    recharges.push({ d, txId: res.body.transaction_id, walletId: res.body.wallet_id });
  }
  const walletId = recharges[0]!.walletId;
  const corrections: Array<() => ReturnType<CorrectionWorld['correct']>> = [];
  for (let i = 0; i < 50; i += 1) {
    const { d, txId } = recharges[i % 10]!;
    corrections.push(await prepared(d, media, txId, i % 2 === 0 ? 400 : null));
  }
  const tasks: Array<Promise<string>> = [];
  for (let i = 0; i < 50; i += 1) {
    tasks.push(corrections[i]!().then((r) => `${r.status} ${r.body.code ?? 'OK'}`));
    tasks.push(
      x.spend(walletId, 50).then(
        () => 'vente',
        (e: { code?: string }) => `vente ${e.code}`,
      ),
    );
  }
  const results = await Promise.all(tasks);
  const tally: Record<string, number> = {};
  for (const r of results) tally[r] = (tally[r] ?? 0) + 1;
  process.stdout.write(`concurrence : ${JSON.stringify(tally)}\n`);
  const allowed = [
    '201 OK',
    '409 ALREADY_REVERSED',
    '422 INSUFFICIENT_FUNDS',
    'vente',
    'vente CL007',
  ];
  expect(Object.keys(tally).filter((k) => !allowed.includes(k))).toEqual([]);
  expect(tally['201 OK']).toBeGreaterThan(0);
  expect(tally['201 OK']).toBeLessThanOrEqual(10);
  expect(await x.paid(walletId)).toBeGreaterThanOrEqual(0);
  expect(await reversedTwice()).toEqual([]);
});

describe('correction contre une autre opération', () => {
  /** Recharge et correction prête sur un guichet neuf. */
  async function ready(amount: number | null) {
    const d = await desk();
    const r = await x.recharge(5000, undefined, { device: d.device });
    return { d, r, send: await prepared(d, r.media, r.txId, amount) };
  }
  const countAndClose = async (db: Client, d: Desk) => {
    await db.query('SELECT count_cash_session($1, 5000, $2, $3)', [
      d.session.sessionId,
      x.c.w.cashierA.userId,
      d.device.deviceId,
    ]);
  };
  const beginClose = (db: Client, d: Desk) =>
    db.query('SELECT * FROM begin_cash_close($1, $2)', [
      d.session.sessionId,
      x.c.w.supervisorA.userId,
    ]);

  it('fermeture de caisse en cours : la correction attend puis est refusée', async () => {
    const { d, r, send } = await ready(1000);
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [x.c.w.ops.a]);
      await countAndClose(db, d);
    });
    const res = await holder(async (db) => {
      await beginClose(db, d);
      const pending = send().then((value) => value);
      await waiting(1);
      await db.query('COMMIT');
      return pending;
    });
    expect([res.status, res.body.code]).toEqual([409, 'CONFLICT_STATE']);
    expect(await x.paid(r.walletId)).toBe(5000);
  });

  it('correction en cours : la fermeture attend, puis le comptage est périmé', async () => {
    const { d, r, send } = await ready(1000);
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [x.c.w.ops.a]);
      await countAndClose(db, d);
    });
    const [sent, closed] = await holder(async (db) => {
      // La correction, session déjà verrouillée, s'arrête sur le solde du portefeuille.
      await db.query(
        `SELECT 1 FROM account_balance b JOIN account a ON a.id = b.account_id
          WHERE a.wallet_id = $1 AND a.purpose = 'WALLET_PAID' FOR UPDATE OF b`,
        [r.walletId],
      );
      const pending = send().then((res) => res);
      await waiting(1);
      const closing = holder(async (other) => {
        await beginClose(other, d);
        await other.query('COMMIT');
        return 'fermée';
      }).catch((e: { code?: string }) => String(e.code));
      await waiting(2);
      await db.query('COMMIT');
      return Promise.all([pending, closing]);
    });
    expect(sent.status).toBe(201);
    expect(closed).toBe('CL102');
  });

  it.each([
    [1000, 409, 'EVENT_CLOSING'],
    [null, 201, undefined],
  ])('événement passant à CLOSING pendant la demande (%s) : %d', async (amount, status, code) => {
    const { send } = await ready(amount);
    const setStatus = (db: Client, value: string) =>
      db.query('UPDATE event SET status = $2 WHERE id = $1', [x.c.w.ids.eventA, value]);
    try {
      const res = await holder(async (db) => {
        await db.query('SET LOCAL session_replication_role = replica');
        await setStatus(db, 'CLOSING');
        const pending = send().then((r) => r);
        await waiting(1);
        await db.query('COMMIT');
        return pending;
      });
      expect([res.status, res.body.code]).toEqual([status, code]);
    } finally {
      await withOwner(async (db) => {
        await db.query('SET session_replication_role = replica');
        await setStatus(db, 'LIVE');
      });
    }
  });

  it('autorité de débit passant à la passerelle : `CL006` refuse, rien d’écrit', async () => {
    const { r, send } = await ready(null);
    const authority = (db: Client, value: string) =>
      db.query('UPDATE ledger SET debit_authority = $2 WHERE id = $1', [x.c.w.ids.ledgerA, value]);
    const before = await x.footprint();
    try {
      const res = await holder(async (db) => {
        // Le verrou que prend la bascule d'autorité : `post_transaction` l'attend, puis relit le grand livre.
        await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
          `debit-authority:${x.c.w.ids.ledgerA}`,
        ]);
        await db.query('SET LOCAL session_replication_role = replica');
        await authority(db, 'EDGE');
        const pending = send().then((value) => value);
        await waiting(1);
        await db.query('COMMIT');
        return pending;
      });
      expect([res.status, res.body.code]).toEqual([409, 'DEBIT_AUTHORITY_EDGE']);
      expect(await x.footprint()).toEqual(before);
      expect(await x.paid(r.walletId)).toBe(5000);
    } finally {
      await withOwner(async (db) => {
        await db.query('SET session_replication_role = replica');
        await authority(db, 'CENTRAL');
      });
    }
  });
});

/**
 * Demandes en vol : par défaut la taille du pool de l'API (10) ; au-delà, elles attendent une connexion
 * (`DB_CONNECT_TIMEOUT_MS`, 3 s), comme toute autre écriture de l'API.
 */
const IN_FLIGHT = Number(process.env.CORRECTION_IN_FLIGHT ?? 10);

it('p95 avec 50 terminaux actifs : sous 1 seconde (NFR-001)', async () => {
  const desks: { d: Desk; media: SeededMedia }[] = [];
  for (let i = 0; i < 50; i += 1) {
    const media = await x.c.fresh(x.c.batches.plain);
    await x.c.activate(media);
    desks.push({ d: await desk(), media });
  }
  const times: number[] = [];
  for (let round = 0; round < 4; round += 1) {
    const sends: Array<() => ReturnType<CorrectionWorld['correct']>> = [];
    for (const { d, media } of desks) {
      const res = await x.c.topup(x.c.topupBody(media, 1000), { device: d.device });
      expect(res.status).toBe(201);
      sends.push(await prepared(d, media, res.body.transaction_id, round % 2 === 0 ? 400 : null));
    }
    const queue = [...sends];
    await Promise.all(
      Array.from({ length: IN_FLIGHT }, async () => {
        for (let send = queue.shift(); send; send = queue.shift()) {
          const start = performance.now();
          const res = await send();
          times.push(performance.now() - start);
          expect([res.status, res.body.code]).toEqual([201, undefined]);
        }
      }),
    );
  }
  times.sort((a, b) => a - b);
  const at = (q: number) => Math.round(times[Math.ceil(times.length * q) - 1]!);
  process.stdout.write(
    `latence correctDeskTopup : n=${times.length} p50=${at(0.5)} ms p95=${at(0.95)} ms max=${at(1)} ms ; ` +
      `50 terminaux, ${IN_FLIGHT} demandes simultanées, ${os.cpus().length}x ${os.cpus()[0]!.model}, ` +
      `${Math.round(os.totalmem() / 2 ** 30)} Gio, charge ${os.loadavg()[0]!.toFixed(1)}\n`,
  );
  expect(at(0.95)).toBeLessThan(1000);
});
