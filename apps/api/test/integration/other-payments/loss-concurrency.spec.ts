// Concurrence des pertes « Autre » par l'API (mission PE, WP04 ; FR-011, NFR-001, NFR-002).
// 1. Ordre des verrous : une autre connexion tient le verrou de la session puis prend `A-TRANSIT` ;
//    l'approbation doit attendre le verrou SANS rien tenir. Ordre inversé : interblocage (`40P01`).
// 2. Cinquante demandes, validations, annulations et rapprochements mêlés : invariants 1 à 4 de
//    `data-model.md`.
// 3. p95 d'une demande et d'une validation d'une perte groupée de 500 achats : moins d'une seconde.
import 'reflect-metadata';
import type { Client } from 'pg';
import { connect, OWNER_URL } from '../../support/db';
import { ledgerIsSound, ownerRows as rows } from '../../support/media-fixtures';
import { createPeWorld, type Desk, type PeWorld } from './pe-fixtures';

jest.setTimeout(900_000);

let p: PeWorld;
let other: Client;

beforeAll(async () => {
  p = await createPeWorld();
  other = await connect(OWNER_URL);
});
afterEach(async () => {
  await other.query('ROLLBACK');
});
afterAll(async () => {
  await other?.end();
  await p?.close();
});

/** Attend qu'une connexion soit bloquée par `other`. */
async function someoneWaits(): Promise<void> {
  const pid = (other as unknown as { processID: number }).processID;
  for (let waited = 0; waited < 15_000; waited += 20) {
    const [r] = await rows<{ n: number }>(
      'SELECT count(*)::int AS n FROM pg_stat_activity WHERE $1 = ANY (pg_blocking_pids(pid))',
      [pid],
    );
    if (r!.n > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error('aucune attente de verrou');
}

/**
 * Ce que fait toute autre écriture de la session : le verrou de la session d'abord, puis le solde
 * d'`A-TRANSIT` (verrouillé ici comme le ferait `post_transaction`, sans écriture à défaire).
 */
async function holdThenWrite(session: Desk, approve: () => Promise<{ body: unknown }>) {
  await other.query('BEGIN');
  await other.query('SELECT other_payment_session_lock($1)', [session.id]);
  const pending = approve();
  // `await` seulement après : la requête part à l'appel de `then`.
  const answer = pending.then((res) => res.body as { status: string });
  await someoneWaits();
  const { rowCount } = await other.query(
    `SELECT 1 FROM account_balance b JOIN account a ON a.id = b.account_id
      WHERE a.ledger_id = $1 AND a.code = 'A-TRANSIT' FOR UPDATE OF b`,
    [p.x.c.w.ids.ledgerA],
  );
  expect(rowCount).toBe(1);
  await other.query('COMMIT');
  return answer;
}

const requestId = async (sent: Promise<{ status: number; body: { [k: string]: unknown } }>) => {
  const res = await sent;
  expect(res.status).toBe(202);
  return res.body.approval_request_id as string;
};

describe('verrou de la session avant toute écriture', () => {
  beforeAll(async () => {
    await p.x.fundTransit(10_000);
  });

  it('perte simple', async () => {
    const s = await p.closedDesk(1, 100);
    const id = await requestId(p.requestSimple(s.purchases[0]!));
    expect((await holdThenWrite(s, () => p.x.approve(id))).status).toBe('EXECUTED');
  });

  it('perte groupée', async () => {
    const s = await p.closedDesk(2, 100);
    const id = await requestId(p.requestGroup(s));
    expect((await holdThenWrite(s, () => p.x.approve(id))).status).toBe('EXECUTED');
  });

  it('annulation', async () => {
    const s = await p.closedDesk(2, 100);
    await p.execute(p.requestGroup(s));
    const id = await requestId(p.requestCancel((await p.lossTx(s.purchases[0]!))!));
    expect((await holdThenWrite(s, () => p.x.approve(id))).status).toBe('EXECUTED');
  });
});

/** Invariants 1 à 4 de `data-model.md`, sur tout le grand livre. */
async function sound(): Promise<void> {
  const ledger = p.x.c.w.ids.ledgerA;
  const [r] = await rows<Record<string, number | string>>(
    `WITH loss AS (
       SELECT DISTINCT o.cash_session_id, o.other_method, o.loss_tx_id AS tx FROM other_payment o
        WHERE o.ledger_id = $1 AND o.loss_tx_id IS NOT NULL),
     per AS (
       SELECT l.cash_session_id, l.other_method, sum(x.amount) AS lost
         FROM loss l JOIN posting x ON x.transaction_id = l.tx
         JOIN account a ON a.id = x.account_id AND a.code = 'L-ORG-PERTES'
        GROUP BY 1, 2)
     SELECT
       (SELECT count(*)::int FROM per k WHERE k.lost > greatest(0,
          least(
            coalesce((SELECT c.declared_amount FROM cash_session_other_count c
                       WHERE c.cash_session_id = k.cash_session_id
                         AND c.other_method = k.other_method
                       ORDER BY c.count_no DESC LIMIT 1), 0),
            (SELECT sum(o.amount) FROM other_payment o
              WHERE o.cash_session_id = k.cash_session_id AND o.other_method = k.other_method))
          - coalesce((SELECT sum(o.amount) FROM other_payment o
                       WHERE o.cash_session_id = k.cash_session_id
                         AND o.other_method = k.other_method
                         AND EXISTS (SELECT 1 FROM external_statement_line s
                                      WHERE s.matched_tx_id = o.tx_id)), 0))) AS over,
       (SELECT count(*)::int FROM loss l
         WHERE (SELECT count(*) FROM other_payment o WHERE o.loss_tx_id = l.tx) <>
               coalesce((SELECT cardinality(g.other_payment_ids) FROM other_payment_group_loss g
                          WHERE g.loss_tx_id = l.tx), 1)) AS unlinked,
       (SELECT count(*)::int FROM other_payment o
         WHERE o.ledger_id = $1 AND o.loss_tx_id IS NOT NULL
           AND (EXISTS (SELECT 1 FROM external_statement_line s WHERE s.matched_tx_id = o.tx_id)
             OR EXISTS (SELECT 1 FROM journal_transaction r WHERE r.reverses_id = o.tx_id))) AS both,
       (SELECT count(*)::int FROM other_payment_loss_cancellation c
         WHERE c.ledger_id = $1
           AND (EXISTS (SELECT 1 FROM other_payment o WHERE o.loss_tx_id = c.loss_tx_id)
             OR (SELECT count(*) FROM journal_transaction r
                  WHERE r.reverses_id = c.loss_tx_id) <> 1)) AS half`,
    [ledger],
  );
  expect(r).toEqual({ over: 0, unlinked: 0, both: 0, half: 0 });
  // Ce grand livre seul : d'autres suites montent des écritures déséquilibrées dans la même base.
  expect(await ledgerIsSound(ledger)).toEqual({ unbalanced: 0, drift: 0 });
}

it('cinquante opérations mêlées : invariants tenus, aucune erreur serveur', async () => {
  const desks: Desk[] = [];
  for (let n = 0; n < 5; n += 1) desks.push(await p.closedDesk(3, 200));
  await p.x.fundTransit(20_000);
  const statuses: number[] = [];
  const executed: string[] = [];
  const approve = async (sent: Promise<{ status: number; body: Record<string, unknown> }>) => {
    const res = await sent;
    statuses.push(res.status);
    if (res.status !== 202) return;
    const done = await p.x.approve(res.body.approval_request_id as string);
    statuses.push(done.status);
    if (done.body.status === 'EXECUTED') executed.push(done.body.action);
  };
  // Deux vagues : la seconde annule les pertes de la première pendant que d'autres s'écrivent.
  const wave = (cancel: string[]) =>
    Promise.all([
      ...desks.flatMap((s) => [
        approve(p.requestGroup(s)),
        approve(p.requestSimple(s.purchases[0]!)),
        p.match(s.purchases[1]!).then((res) => statuses.push(res.status)),
      ]),
      ...cancel.map((tx) => approve(p.requestCancel(tx))),
    ]);
  await wave([]);
  await sound();
  const lost = await p.losses(p.x.c.w.operatorAdminA, '?limit=200');
  await wave(lost.body.data.map((l: { loss_transaction_id: string }) => l.loss_transaction_id));
  await sound();
  // Troisième vague d'annulations et de rapprochements, jusqu'à cinquante demandes au moins.
  const left = await p.losses(p.x.c.w.operatorAdminA, '?limit=200');
  await Promise.all([
    ...left.body.data.map((l: { loss_transaction_id: string }) =>
      approve(p.requestCancel(l.loss_transaction_id)),
    ),
    ...desks.map((s) => p.match(s.purchases[2]!).then((res) => statuses.push(res.status))),
  ]);
  await sound();
  expect(statuses.filter((status) => status >= 500)).toEqual([]);
  expect(statuses.length).toBeGreaterThanOrEqual(50);
  expect(executed).toContain('OTHER_PAYMENT_LOSS_CANCELLATION');
});

it('p95 à 500 achats : demande et validation sous une seconde', async () => {
  await p.x.fundTransit(100_000);
  const s = await p.closedDesk(500, 25_000, 100);
  const asks: number[] = [];
  const approvals: number[] = [];
  const timed = async <T>(into: number[], work: () => Promise<T>): Promise<T> => {
    const start = performance.now();
    const out = await work();
    into.push(performance.now() - start);
    return out;
  };
  for (let n = 0; n < 20; n += 1) {
    const sent = await timed(asks, () => p.requestGroup(s));
    expect(sent.status).toBe(202);
    expect(sent.body.payload.other_payment_ids).toHaveLength(500);
    const done = await timed(approvals, () => p.x.approve(sent.body.approval_request_id));
    expect(done.body.status).toBe('EXECUTED');
    await p.execute(p.requestCancel((await p.lossTx(s.purchases[0]!))!));
  }
  const p95 = (all: number[]) => [...all].sort((a, b) => a - b)[Math.ceil(all.length * 0.95) - 1]!;
  console.info(
    `p95 sur 20 tours à 500 achats : demande ${p95(asks).toFixed(0)} ms, ` +
      `validation ${p95(approvals).toFixed(0)} ms`,
  );
  expect(p95(asks)).toBeLessThan(1000);
  expect(p95(approvals)).toBeLessThan(1000);
});
