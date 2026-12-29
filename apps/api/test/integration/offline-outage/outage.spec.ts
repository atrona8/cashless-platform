// Essai de coupure (mission AL, lot WP18, T076 à T079 ; FR-029) : 10 terminaux, 30 minutes hors
// ligne simulées par les dates des opérations, puis synchronisation parallèle par les routes
// réelles, lots désordonnés, rejoués à l'identique et reconstruits (sync_protocol.md §6.2). Les
// attendus sortent du scénario (`outage-scenario.ts`), jamais de la base. Puis chaque écart est
// résolu à deux (WP08). Accès direct à la base : amorçage (dont le recul de 40 minutes de
// l'enrôlement, des sessions et des configurations) et lectures.
import 'reflect-metadata';
import { tapBody, ownerRows } from '../../support/media-fixtures';
import { withOwner } from '../../support/db';
import { sleep } from '../../support/offline-dataset';
import type { TerminalResponse } from '../../support/test-terminal';
import { ResolutionApiWorld } from '../anomalies/resolution-fixtures';
import type { OfflineTerminal } from '../offline/processing-fixtures';
import type { PayMedia } from '../payments/payments-fixtures';
import { asOperator } from '../vendors/vendor-fixtures';
import {
  BATCHES,
  SEED,
  TERMINALS,
  WALLETS,
  WINDOW_SECONDS,
  buildScenario,
  expectedOf,
  type PlannedOp,
} from './outage-scenario';

jest.setTimeout(240_000);

type Built = ReturnType<OfflineTerminal['t']['buildBatch']>;
type Result = Record<string, unknown> & { seq: number; status: string; transaction_id?: string };
interface Sent {
  terminal: number;
  batch: Built;
  results: Result[];
}

const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);

describe(`essai de coupure : 10 terminaux, 30 minutes (graine ${SEED})`, () => {
  const scenario = buildScenario();
  const expected = expectedOf(scenario);
  const total = sum(expected.shortfall);
  let w: ResolutionApiWorld;
  let terminals: OfflineTerminal[];
  const media: PayMedia[] = [];
  /** Heure de début de la coupure (horloge de Node, seule à dater les opérations). */
  let start = 0;
  const sent: Sent[] = [];
  let gaps = 0;

  const occurredAt = (o: PlannedOp) => new Date(start + o.at * 1000).toISOString();
  const keyOf = (o: PlannedOp) =>
    `${terminals[o.terminal]!.t.serial}:${String(o.seq).padStart(4, '0')}`;

  /** Terminal enrôlé, politique hors ligne posée et configuration servie (montage). */
  async function offlineTerminal(): Promise<OfflineTerminal> {
    const t = await w.pw.pw.terminal({ mode: 'CATALOG_POS' });
    const policy = {
      offline_enabled: true,
      max_per_sale: 100_000,
      max_per_media_per_device: 1_000_000,
      max_total_per_device: 10_000_000,
      max_snapshot_age_seconds: 7200,
    };
    const configId = await withOwner((db) =>
      asOperator(db, w.op, async () => {
        await db.query('SELECT set_offline_policy($1, $2, $3::jsonb, NULL, $4)', [
          'DEVICE',
          t.t.deviceId,
          JSON.stringify(policy),
          w.author.userId,
        ]);
        const served = await db.query<{ id: string }>(
          'SELECT id::text FROM record_config_served($1)',
          [t.t.deviceId],
        );
        return Number(served.rows[0]!.id);
      }),
    );
    return { ...t, configId };
  }

  beforeAll(async () => {
    w = await ResolutionApiWorld.create();
    // Sessions ouvertes une à une : le même vendeur sert les 10 terminaux.
    terminals = [];
    for (let i = 0; i < TERMINALS; i += 1) terminals.push(await offlineTerminal());
    for (const wallet of WALLETS) media.push(...(await w.pw.pw.media(1, wallet.funds)));
    const ids = terminals.map((t) => t.t.deviceId);
    // La coupure a commencé il y a plus de 30 minutes : tout ce qui est daté recule d'autant.
    for (const [table, set] of [
      ['device_status_history', `at = at - interval '40 minutes'`],
      ['device_config_served', `served_at = served_at - interval '40 minutes'`],
      [
        'vendor_session',
        `opened_at = opened_at - interval '40 minutes',
         expires_at = expires_at - interval '40 minutes'`,
      ],
    ])
      await w.force(`UPDATE ${table} SET ${set} WHERE device_id = ANY($1::uuid[])`, [ids]);
    const versions: number[] = [];
    for (const t of terminals) versions.push(await w.pw.snapshot(t, media, { generatedAgo: 2100 }));
    start = Date.now() - (WINDOW_SECONDS + 60) * 1000;

    for (let terminal = 0; terminal < TERMINALS; terminal += 1) {
      const t = terminals[terminal]!;
      for (let b = 0; b < BATCHES; b += 1) {
        const ops = scenario.ops
          .filter((o) => o.terminal === terminal && o.batch === b)
          .map((o) => {
            const common = {
              type: o.type,
              occurred_at: occurredAt(o),
              snapshot_version: versions[terminal],
              config_id: t.configId,
              vendor_session_id: t.sessionId,
              online_status: 'NOT_ATTEMPTED',
            };
            return o.type === 'REVERSAL'
              ? { ...common, reverses_seq: o.reversesSeq }
              : {
                  ...common,
                  amount: o.amount,
                  currency: 'XOF',
                  tap: tapBody(media[o.wallet]!.media, o.counter, { occurred_at: occurredAt(o) }),
                };
          });
        sent.push({
          terminal,
          batch: t.t.buildBatch(ops, { ledgerId: w.pw.ledgerId }),
          results: [],
        });
      }
    }
  });
  afterAll(async () => {
    await w?.close();
  });

  /** Envoi d'un lot ; « un lot est en cours » ou « pool plein » : renvoi du même lot. */
  async function deliver(terminal: number, batch: Built): Promise<TerminalResponse> {
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const res = await terminals[terminal]!.t.submitBatch(
        w.pw.pw.api.baseUrl,
        w.pw.pw.api.tls.serverCaPem,
        batch,
      );
      if (res.status === 200) return res;
      if (![409, 503].includes(res.status) || res.body.code === 'CHAIN_BROKEN')
        throw new Error(`lot refusé : ${res.status} ${res.text}`);
      await sleep(25);
    }
    throw new Error('lot jamais accepté');
  }

  const results = (res: TerminalResponse) => res.body.results as Result[];

  it('le scénario couvre 30 minutes, des annulations et des dépassements partagés', () => {
    const at = scenario.ops.map((o) => o.at);
    expect(Math.max(...at) - Math.min(...at)).toBe(WINDOW_SECONDS);
    expect(scenario.ops.filter((o) => o.type === 'REVERSAL').length).toBeGreaterThan(20);
    for (const family of ['TIGHT', 'EMPTY', 'SOLO'])
      expect(
        sum(expected.shortfall.filter((_, i) => WALLETS[i]!.family === family)),
      ).toBeGreaterThan(0);
    // Un même bracelet à découvert est passé sur plusieurs terminaux.
    for (const [i, wallet] of WALLETS.entries())
      if (wallet.family === 'TIGHT')
        expect(
          new Set(scenario.ops.filter((o) => o.wallet === i).map((o) => o.terminal)).size,
        ).toBeGreaterThan(5);
    expect(scenario.delivery.some((order) => order.some((b, i) => b !== i))).toBe(true);
  });

  it('synchronisation parallèle, désordonnée, rejouée : mêmes résultats', async () => {
    const batchOf = (terminal: number, b: number) => sent[terminal * BATCHES + b]!;
    // Les 10 terminaux ensemble ; chacun envoie ses lots dans le désordre, deux fois à la fois.
    await Promise.all(
      scenario.delivery.map(async (order, terminal) => {
        for (const b of order) {
          const entry = batchOf(terminal, b);
          const [first, second] = await Promise.all([
            deliver(terminal, entry.batch),
            deliver(terminal, entry.batch),
          ]);
          if ((first!.body.missing_seqs as number[]).length > 0) gaps += 1;
          expect(JSON.stringify(results(second!))).toBe(JSON.stringify(results(first!)));
          entry.results = results(first!);
        }
      }),
    );
    expect(gaps).toBeGreaterThan(0);
    // Tout est renvoyé une troisième fois, lot terminé.
    await Promise.all(
      sent.map(async (entry) => {
        const again = await deliver(entry.terminal, entry.batch);
        expect(JSON.stringify(results(again))).toBe(JSON.stringify(entry.results));
      }),
    );
    // Réponse perdue et lot reconstruit : mêmes numéros, mêmes contenus, AUTRE identifiant.
    await Promise.all(
      terminals.map(async (t, terminal) => {
        const original = sent[terminal * BATCHES + 1]!;
        const { operations, prev } = original.batch.journal;
        const rebuilt = t.t.buildBatch(
          operations.map(({ seq: _seq, chain_hash: _hash, ...op }) => op as never),
          { ledgerId: w.pw.ledgerId, fromSeq: Number(operations[0]!.seq), prev },
        );
        const res = await deliver(terminal, rebuilt);
        expect(results(res).map((r) => [r.seq, r.transaction_id])).toEqual(
          original.results.map((r) => [r.seq, r.transaction_id]),
        );
        expect(results(res).every((r) => r.status === 'DUPLICATE')).toBe(true);
      }),
    );
  });

  it('chaque opération est écrite une fois et une seule, avec son montant et sa date', async () => {
    const ids = terminals.map((t) => t.t.deviceId);
    const rows = await ownerRows<{
      key: string;
      id: string;
      type: string;
      device_id: string;
      media_id: string;
      at: Date;
      party: string;
      other: string;
    }>(
      `SELECT t.idempotency_key AS key, t.id, t.type, t.device_id, t.media_id, t.occurred_at AS at,
              sum(p.amount) FILTER (WHERE a.party)::text AS party,
              sum(p.amount) FILTER (WHERE NOT a.party)::text AS other
         FROM journal_transaction t JOIN posting p ON p.transaction_id = t.id
         JOIN (SELECT id, purpose IN ('WALLET_PAID','WALLET_PROMO','SUSPENSE') AS party
                 FROM account) a ON a.id = p.account_id
        WHERE t.ledger_id = $1 AND t.device_id = ANY($2::uuid[])
        GROUP BY t.id ORDER BY t.idempotency_key`,
      [w.pw.ledgerId, ids],
    );
    const written = rows.map((r) => ({
      key: r.key,
      type: r.type,
      device: r.device_id,
      media: r.media_id,
      at: r.at.toISOString(),
      party: Number(r.party),
      other: Number(r.other),
    }));
    const planned = scenario.ops.map((o) => {
      const signed = o.type === 'PURCHASE' ? o.amount : -o.amount;
      return {
        key: keyOf(o),
        type: o.type,
        device: terminals[o.terminal]!.t.deviceId,
        media: media[o.wallet]!.media.id,
        at: occurredAt(o),
        party: signed,
        other: -signed,
      };
    });
    planned.sort((a, b) => (a.key < b.key ? -1 : 1));
    written.sort((a, b) => (a.key < b.key ? -1 : 1));
    expect(written).toEqual(planned);

    // Chaque réponse désigne l'écriture de SA clé ; aucun refus, aucune reprise demandée.
    const byKey = new Map(rows.map((r) => [r.key, r.id]));
    for (const entry of sent)
      for (const r of entry.results) {
        expect(['ACCEPTED', 'ACCEPTED_WITH_SHORTFALL']).toContain(r.status);
        expect(r.transaction_id).toBe(byKey.get(String(r.idempotency_key)));
      }
    expect(sum(sent.map((e) => e.results.length))).toBe(scenario.ops.length);

    const [registry] = await ownerRows<{ n: number; distinct_seq: number; orphan: number }>(
      `SELECT count(*)::int AS n, count(DISTINCT (device_id, seq))::int AS distinct_seq,
              count(*) FILTER (WHERE transaction_id IS NULL)::int AS orphan
         FROM device_seq_registry WHERE device_id = ANY($1::uuid[])`,
      [ids],
    );
    expect(registry).toEqual({
      n: scenario.ops.length,
      distinct_seq: scenario.ops.length,
      orphan: 0,
    });
    const devices = await ownerRows<{ contiguous: number; chained: number }>(
      `SELECT contiguous_acked_seq::int AS contiguous, last_chain_seq::int AS chained
         FROM device WHERE id = ANY($1::uuid[])`,
      [ids],
    );
    const last = scenario.ops.length / TERMINALS;
    expect(devices).toEqual(ids.map(() => ({ contiguous: last, chained: last })));
  });

  /** Solde du compte d'attente, par la route et par la base. */
  async function suspense(): Promise<number> {
    const res = await w.call('GET', `/events/${w.eventId}/suspense-balance`, w.author);
    if (res.status !== 200) throw new Error(`solde : ${res.status} ${res.text}`);
    const [row] = await ownerRows<{ b: string }>(
      `SELECT coalesce(sum(ab.balance), 0)::text AS b FROM account a
         JOIN account_balance ab ON ab.account_id = a.id
        WHERE a.ledger_id = $1 AND a.code = 'S-ATTENTE'`,
      [w.pw.ledgerId],
    );
    expect(res.body.balance).toBe(Number(row!.b));
    return Number(row!.b);
  }

  const anomalies = () =>
    ownerRows<{ id: string; kind: string; status: string; amount: string; media_id: string }>(
      `SELECT id, kind, status, amount::text, media_id FROM anomaly WHERE ledger_id = $1
        ORDER BY created_at, id`,
      [w.pw.ledgerId],
    );
  const openShortfalls = async () =>
    (await anomalies()).filter((a) => a.kind === 'OFFLINE_SHORTFALL' && a.status === 'OPEN');

  async function ledgerInvariants(): Promise<void> {
    const [row] = await ownerRows<{
      unbalanced: number;
      drift: number;
      zero: string;
      equal: boolean;
    }>(
      `SELECT (SELECT count(*)::int FROM (SELECT transaction_id FROM posting WHERE ledger_id = $1
                 GROUP BY transaction_id HAVING sum(amount) <> 0) x) AS unbalanced,
              (SELECT count(*)::int FROM balance_drift d JOIN account a ON a.id = d.account_id
                WHERE a.ledger_id = $1) AS drift,
              must_be_zero::text AS zero, money_held = total_claims AS equal
         FROM ledger_invariant WHERE ledger_id = $1`,
      [w.pw.ledgerId],
    );
    expect(row).toEqual({ unbalanced: 0, drift: 0, zero: '0', equal: true });
  }

  it('S-ATTENTE = somme des dépassements = somme des anomalies = attendu du scénario', async () => {
    expect(await suspense()).toBe(total);
    const open = await openShortfalls();
    const perWallet = media.map((m) =>
      sum(open.filter((a) => a.media_id === m.media.id).map((a) => Number(a.amount))),
    );
    expect(perWallet).toEqual(expected.shortfall);
    // Dépassements annoncés aux terminaux, moins ceux des ventes annulées ensuite.
    const cancelled = new Set(
      scenario.ops
        .filter((o) => o.type === 'REVERSAL')
        .map((o) => `${o.terminal}:${o.reversesSeq}`),
    );
    const announced = sent.flatMap((e) =>
      e.results
        .filter((r) => !cancelled.has(`${e.terminal}:${r.seq}`))
        .map((r) => Number(r.shortfall_amount ?? 0)),
    );
    expect(sum(announced)).toBe(total);
    expect(announced.filter((v) => v > 0)).toHaveLength(open.length);

    for (const [i, m] of media.entries())
      expect([i, await w.spendable(m)]).toEqual([i, expected.spendable[i]]);
    // Aucune autre anomalie : les trous dus au désordre sont tous refermés.
    const all = await anomalies();
    expect([...new Set(all.map((a) => a.kind))].sort()).toEqual(['OFFLINE_SHORTFALL', 'SEQ_GAP']);
    expect(all.filter((a) => a.kind === 'SEQ_GAP' && a.status !== 'RESOLVED')).toEqual([]);
    for (const a of all.filter((x) => x.kind === 'OFFLINE_SHORTFALL' && x.status !== 'OPEN'))
      expect([a.status, a.amount]).toEqual(['RESOLVED', '0']);
    await ledgerInvariants();
  });

  it('tous les écarts résolus à deux : S-ATTENTE revient à zéro', async () => {
    const open = await openShortfalls();
    expect(open.length).toBeGreaterThan(0);
    for (let i = 0; i < open.length; i += 5)
      await Promise.all(open.slice(i, i + 5).map((a) => w.resolve(a.id)));
    expect(await suspense()).toBe(0);
    expect(await openShortfalls()).toEqual([]);
    const [written] = await ownerRows<{ n: number; amount: string }>(
      `SELECT count(DISTINCT t.id)::int AS n, (-sum(p.amount))::text AS amount
         FROM journal_transaction t JOIN posting p ON p.transaction_id = t.id
         JOIN account a ON a.id = p.account_id AND a.code = 'S-ATTENTE'
        WHERE t.ledger_id = $1 AND t.type = 'ANOMALY_RESOLUTION'`,
      [w.pw.ledgerId],
    );
    expect({ n: written!.n, amount: Number(written!.amount) }).toEqual({
      n: open.length,
      amount: total,
    });
    // Une seconde résolution du même écart n'écrit rien.
    expect((await w.request(open[0]!.id)).status).toBe(409);
    await ledgerInvariants();
  });
});
