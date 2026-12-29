// Relevés lourds (mission AL, lot WP16, ADR-446) : droits d'abord, attente sans connexion et
// bornée, place toujours rendue, demandes identiques partagées, page JSON du relevé non comptée.
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { PG_POOL } from '../../../src/db/pool.token';
import { TenantTx } from '../../../src/db/tenant-tx';
import { ProblemException } from '../../../src/errors/problem';
import {
  HEAVY_STATEMENT_MAX_WAITING,
  HEAVY_STATEMENT_SLOTS,
  HEAVY_STATEMENT_WAIT_MS,
  HeavyStatementLimit,
  statementKey,
} from '../../../src/statements/heavy-statement-limit';
import { PartyStatementService } from '../../../src/statements/party-statement.service';
import { contractViolations } from '../../support/contract-schema';
import { createStatementsWorld, expected, type StatementsWorld } from './statements-world';

jest.setTimeout(600_000);

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (done: () => boolean) => {
  for (let i = 0; i < 500 && !done(); i++) await pause(20);
  expect(done()).toBe(true);
};
const present = () => new AbortController().signal;
let serial = 0;
const distinct = () => `calcul-${++serial}`;

/** Occupe toutes les places jusqu'à l'appel de la fonction rendue. */
function occupy(limit: HeavyStatementLimit): () => Promise<unknown> {
  let open!: () => void;
  const gate = new Promise<void>((resolve) => (open = resolve));
  const held = Array.from({ length: HEAVY_STATEMENT_SLOTS }, () =>
    limit.run(distinct(), present(), () => gate),
  );
  return () => {
    open();
    return Promise.all(held);
  };
}

/** Refus pour affluence : `503 SERVICE_UNAVAILABLE`, `Retry-After` de 3 à 7 s. */
const expectBusy = (error: unknown) => {
  expect(error).toBeInstanceOf(ProblemException);
  const problem = error as ProblemException;
  expect([problem.code, problem.status]).toEqual(['SERVICE_UNAVAILABLE', 503]);
  expect(problem.headers!['Retry-After']).toMatch(/^[3-7]$/);
};
const refusal = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('aurait dû être refusé');
    },
    (error: unknown) => error,
  );

describe('HeavyStatementLimit', () => {
  afterEach(() => jest.useRealTimers());

  it('au plus HEAVY_STATEMENT_SLOTS calculs à la fois, dans l’ordre d’arrivée', async () => {
    const limit = new HeavyStatementLimit();
    let running = 0;
    let most = 0;
    const order: number[] = [];
    await Promise.all(
      Array.from({ length: 7 }, (_, i) =>
        limit.run(distinct(), present(), async () => {
          order.push(i);
          most = Math.max(most, ++running);
          await pause(5);
          running -= 1;
        }),
      ),
    );
    expect(most).toBe(HEAVY_STATEMENT_SLOTS);
    expect(order).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(limit.waiting).toBe(0);
  }, 5_000);

  it('erreur, même immédiate : la place est rendue', async () => {
    const limit = new HeavyStatementLimit();
    for (let i = 0; i < HEAVY_STATEMENT_SLOTS + 1; i++) {
      await expect(
        limit.run(distinct(), present(), () => Promise.reject(new Error('délai'))),
      ).rejects.toThrow('délai');
      await expect(
        limit.run(distinct(), present(), () => {
          throw new Error('aussitôt');
        }),
      ).rejects.toThrow('aussitôt');
    }
    await expect(limit.run(distinct(), present(), async () => 'ok')).resolves.toBe('ok');
  }, 5_000);

  it('attente bornée : refus au bout du délai, demande retirée, rien calculé', async () => {
    jest.useFakeTimers();
    expect(HEAVY_STATEMENT_WAIT_MS).toBe(10_000);
    const limit = new HeavyStatementLimit();
    const release = occupy(limit);
    const work = jest.fn(async () => 'calculé');
    const late = refusal(limit.run('a', present(), work));
    await jest.advanceTimersByTimeAsync(HEAVY_STATEMENT_WAIT_MS - 1);
    expect(limit.waiting).toBe(1);
    await jest.advanceTimersByTimeAsync(1);
    expectBusy(await late);
    expect(limit.waiting).toBe(0);
    await release();
    expect(work).not.toHaveBeenCalled();
    await expect(limit.run('a', present(), work)).resolves.toBe('calculé');
  }, 5_000);

  it('un calcul commencé n’est plus borné par le délai d’attente', async () => {
    jest.useFakeTimers();
    const limit = new HeavyStatementLimit();
    const release = occupy(limit);
    let finish!: (value: string) => void;
    const waited = limit.run('a', present(), () => new Promise<string>((r) => (finish = r)));
    await release();
    await jest.advanceTimersByTimeAsync(2 * HEAVY_STATEMENT_WAIT_MS);
    finish('long');
    await expect(waited).resolves.toBe('long');
  }, 5_000);

  it('au plus HEAVY_STATEMENT_MAX_WAITING demandes en attente, identiques comprises', async () => {
    expect(HEAVY_STATEMENT_MAX_WAITING).toBe(40);
    const limit = new HeavyStatementLimit();
    const release = occupy(limit);
    const queued = Array.from({ length: HEAVY_STATEMENT_MAX_WAITING }, (_, i) =>
      limit.run(i % 2 ? 'commun' : distinct(), present(), async () => i),
    );
    expect(limit.waiting).toBe(HEAVY_STATEMENT_MAX_WAITING);
    for (const key of [distinct(), 'commun'])
      expectBusy(await refusal(limit.run(key, present(), async () => 0)));
    await release();
    expect(await Promise.all(queued)).toHaveLength(HEAVY_STATEMENT_MAX_WAITING);
  }, 5_000);

  it('demandes identiques : un seul calcul, rien de gardé ensuite, échec rendu à tous', async () => {
    const limit = new HeavyStatementLimit();
    const work: jest.Mock<Promise<number>, []> = jest.fn(async (): Promise<number> => {
      await pause(5);
      return work.mock.calls.length;
    });
    const together = await Promise.all([1, 2, 3].map(() => limit.run('k', present(), work)));
    expect(together).toEqual([1, 1, 1]);
    await expect(limit.run('k', present(), work)).resolves.toBe(2);
    const failing = jest.fn(() => Promise.reject(new Error('base')));
    const failed = await Promise.all([1, 2].map(() => refusal(limit.run('k', present(), failing))));
    expect(failed.map((e) => (e as Error).message)).toEqual(['base', 'base']);
    expect(failing).toHaveBeenCalledTimes(1);
    await expect(limit.run('k', present(), work)).resolves.toBe(3);
  }, 5_000);

  it('départ d’un client : le calcul des autres continue ; seul, il quitte la file', async () => {
    const limit = new HeavyStatementLimit();
    const work = jest.fn(async () => 'calculé');
    const already = new AbortController();
    already.abort();
    await expect(limit.run('k', already.signal, work)).resolves.toBeUndefined();
    const release = occupy(limit);
    const first = new AbortController();
    const alone = new AbortController();
    const leaving = limit.run('k', first.signal, work);
    const staying = limit.run('k', present(), work);
    const lonely = jest.fn(async () => 'seul');
    const abandoned = limit.run('s', alone.signal, lonely);
    first.abort();
    alone.abort();
    await expect(leaving).resolves.toBeUndefined();
    await expect(abandoned).resolves.toBeUndefined();
    expect(limit.waiting).toBe(1);
    await release();
    await expect(staying).resolves.toBe('calculé');
    expect(lonely).not.toHaveBeenCalled();
    // Départ pendant le calcul : l'autre reçoit quand même le résultat.
    const during = new AbortController();
    let finish!: (value: string) => void;
    const slow = () => new Promise<string>((r) => (finish = r));
    const gone = limit.run('p', during.signal, slow);
    const kept = limit.run('p', present(), slow);
    await pause(5);
    during.abort();
    await expect(gone).resolves.toBeUndefined();
    finish('gardé');
    await expect(kept).resolves.toBe('gardé');
  }, 5_000);

  it('la clé sépare prestataire, événement, partie, format et vue', () => {
    const base = {
      operatorId: 'o',
      eventId: 'e',
      kind: 'MERCHANT',
      partyId: 'p',
      format: 'csv' as const,
      view: 'LINES' as const,
    };
    const keys = [
      base,
      { ...base, operatorId: 'autre' },
      { ...base, eventId: 'autre' },
      { ...base, kind: 'ORGANIZER' },
      { ...base, partyId: 'autre' },
      { ...base, partyId: null },
      { ...base, format: 'json' as const },
      { ...base, view: 'ARTICLES' as const },
    ].map(statementKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(statementKey({ ...base })).toBe(keys[0]);
  });
});

describe('relevés lourds : routes', () => {
  let w: StatementsWorld;
  let limit: HeavyStatementLimit;
  /** Nom des connexions de ce fichier : la base est partagée avec les suites voisines. */
  const appName = `releves-lourds-${randomUUID()}`;
  const appNameBefore = process.env.PGAPPNAME;
  const idleInTransaction = async () => {
    const [row] = await w.owner<{ mine: number; idle: number }>(
      `SELECT count(*)::int AS mine,
              count(*) FILTER (WHERE state LIKE 'idle in transaction%')::int AS idle
         FROM pg_stat_activity WHERE application_name = $1`,
      [appName],
    );
    // Le filtre voit bien les connexions du test (au moins celle qui interroge).
    expect(row!.mine).toBeGreaterThan(0);
    return row!.idle;
  };
  beforeAll(async () => {
    process.env.PGAPPNAME = appName;
    w = await createStatementsWorld();
    await w.replayTo(expected.after_closing.after_tx);
    // Un seul serveur à l'écoute : les requêtes simultanées s'y connectent toutes.
    await w.app.listen(0, '127.0.0.1');
    limit = w.app.get(HeavyStatementLimit);
  });
  afterAll(async () => {
    if (appNameBefore === undefined) delete process.env.PGAPPNAME;
    else process.env.PGAPPNAME = appNameBefore;
    await w.close();
  });
  afterEach(() => jest.restoreAllMocks());

  const merchant = () => w.fx.parties.FOOD;
  const articles = (query = '', party = merchant()) =>
    w.eventPath(`/statements/merchant-articles?party_id=${party}${query}`);
  const statement = (query = '', party = merchant()) =>
    w.eventPath(`/statements/MERCHANT?party_id=${party}${query}`);
  const csv = () => statement('&format=csv');
  const heavy = () => [articles(), articles('&format=csv'), csv()];
  const exports = () =>
    w.owner<{ actor_id: string }>(
      // Cet événement seul : d'autres suites exportent en parallèle sur la même base.
      `SELECT actor_id FROM audit_log
        WHERE action = 'PARTY_STATEMENT_EXPORTED' AND object_id = $1 ORDER BY id`,
      [w.fx.eventId],
    );
  /** Envoie la requête sans attendre sa réponse. */
  const send = (path: string, token?: string) => w.get(path, token).then((res) => res);

  it('places prises : droits jugés, page JSON servie, lourds en attente sans connexion', async () => {
    const release = occupy(limit);
    let answered = 0;
    // Plus de requêtes que de connexions au pool (10).
    const queued = Array.from({ length: 12 }, (_, i) =>
      send(heavy()[i % 3]!).then((res) => {
        answered += 1;
        return res;
      }),
    );
    try {
      await until(() => limit.waiting === 12);
      expect(await idleInTransaction()).toBe(0);
      // Le contrôle rougit bien si une connexion du pool de l'API est gardée dans une transaction.
      const held = await w.app.get<Pool>(PG_POOL, { strict: false }).connect();
      try {
        await held.query('BEGIN');
        expect(await idleInTransaction()).toBe(1);
      } finally {
        await held.query('ROLLBACK');
        held.release();
      }
      expect((await w.get(statement()).timeout(5_000)).status).toBe(200);
      const other = w.people.merchantFood.token;
      for (const path of [articles, statement]) {
        const query = path === statement ? '&format=csv' : '';
        const get = (party?: string, token?: string) =>
          w.get(path(query, party), token).timeout(5_000);
        expect((await get(w.fx.parties.TEE, other)).status).toBe(404);
        expect((await get(merchant(), w.people.cashier.token)).status).toBe(403);
        expect((await get(randomUUID())).status).toBe(404);
      }
      expect(answered).toBe(0);
    } finally {
      await release();
      await Promise.allSettled(queued);
    }
    for (const res of await Promise.all(queued)) expect(res.status).toBe(200);
  });

  it('demandes identiques : une lecture, le même fichier, un export tracé par demandeur', async () => {
    const service = w.app.get(PartyStatementService);
    const read = jest.spyOn(service, 'csvRows');
    const before = (await exports()).length;
    const askers = [w.fx.people.operatorAdmin, w.fx.people.organizerAdmin, w.people.merchantFood];
    const release = occupy(limit);
    const queued = askers.map((who) => send(csv(), who.token));
    let foreign: number;
    try {
      await until(() => limit.waiting === askers.length);
      // Un autre prestataire ne rejoint jamais ce calcul : refusé avant la file.
      const theirs = await w.get(csv(), w.people.foreignOperator.token).timeout(5_000);
      foreign = theirs.status;
    } finally {
      await release();
      await Promise.allSettled(queued);
    }
    const results = await Promise.all(queued);
    expect(foreign).toBe(404);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(new Set(results.map((r) => r.text)).size).toBe(1);
    expect(read).toHaveBeenCalledTimes(1);
    const rows = (await exports()).slice(before);
    expect(new Set(rows.map((r) => r.actor_id)).size).toBe(askers.length);
    // Rien n'est gardé : la demande suivante relit la base.
    expect((await w.get(csv())).text).toBe(results[0]!.text);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('lecture par paquets : mêmes lignes quelle que soit leur taille, ni trou ni doublon', async () => {
    const service = w.app.get(PartyStatementService);
    const tx = w.app.get(TenantTx);
    const op = w.fx.parties.OPE;
    for (const [kind, party] of [
      ['MERCHANT', merchant()],
      ['ORGANIZER', w.fx.parties.ORG],
    ] as const) {
      const read = (size?: number) =>
        tx.run(op, async (client) => {
          const event = await service.event(client, w.fx.eventId);
          return service.csvRows(client, kind, event, party, size);
        });
      const whole = await read();
      const total = whole.reduce((n, run) => n + run.length, 0);
      expect(total).toBeGreaterThan(3);
      for (const size of [1, 3, total]) expect(await read(size)).toEqual(whole);
      expect(new Set(whole.flat().map((r) => r.posting_id)).size).toBe(total);
    }
  });

  it('droits retirés pendant l’attente : rien n’est rendu ni tracé', async () => {
    const before = (await exports()).length;
    const release = occupy(limit);
    const queued = heavy().map((path) => send(path));
    try {
      await until(() => limit.waiting === queued.length);
      jest.spyOn(w.app.get(PartyStatementService), 'participates').mockResolvedValue(false);
    } finally {
      await release();
      await Promise.allSettled(queued);
    }
    for (const res of await Promise.all(queued)) expect(res.status).toBe(404);
    expect((await exports()).length).toBe(before);
  });

  it('échec de l’audit : le fichier ne part pas', async () => {
    const service = w.app.get(PartyStatementService);
    jest.spyOn(service, 'recordCsvExport').mockRejectedValue(new Error('audit indisponible'));
    const res = await w.get(csv());
    expect(res.status).toBe(500);
    expect(res.text).not.toContain('occurred_at');
  });

  it('attente de 10 s dépassée : 503 et Retry-After sur les deux opérations', async () => {
    const before = (await exports()).length;
    const release = occupy(limit);
    let results: Array<Awaited<ReturnType<typeof send>>>;
    try {
      // Borne : sans le refus, le test échoue au lieu de garder les places.
      results = await Promise.all(
        heavy().map((path) =>
          w
            .get(path)
            .timeout(20_000)
            .then((res) => res),
        ),
      );
    } finally {
      await release();
    }
    for (const res of results) {
      expect(res.status).toBe(503);
      expect(res.headers['retry-after']).toMatch(/^[3-7]$/);
      expect(res.body.code).toBe('SERVICE_UNAVAILABLE');
      // `request_id` manque à toutes les erreurs (antérieur à AL) : complété comme ailleurs.
      expect(contractViolations('Problem', { ...res.body, request_id: randomUUID() })).toEqual([]);
    }
    expect(limit.waiting).toBe(0);
    expect((await exports()).length).toBe(before);
    expect((await w.get(csv())).status).toBe(200);
  }, 40_000);

  it('client parti pendant l’attente : rien n’est calculé ni tracé, la file avance', async () => {
    const before = (await exports()).length;
    const release = occupy(limit);
    const leaving = w.get(csv());
    try {
      leaving.end(() => undefined);
      await until(() => limit.waiting === 1);
      leaving.abort();
      await until(() => limit.waiting === 0);
    } finally {
      await release();
    }
    expect((await w.get(csv())).status).toBe(200);
    expect((await exports()).length).toBe(before + 1);
  });
});
