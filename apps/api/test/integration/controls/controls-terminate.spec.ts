// Coupure des transactions de plus de 60 s (mission AL, WP15 ; ADR-436, FR-026) : vraies sessions,
// fonctions appartenant au rôle dédié `ledger_tx_cutter` posé par post-roles.sql. La durée n'est
// réglable nulle part : la suite attend réellement 61 s, une seule fois. Les tests se suivent et
// partagent les sessions. Les rôles `al15_inconnu` et `cashless_app_al15` sont communs au serveur :
// créés et retirés ici ; une appartenance du rôle dédié est retirée puis rendue : à lancer seule.
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import type { TestingModule } from '@nestjs/testing';
import type { Client } from 'pg';
import { LongTransactionsWorker } from '../../../src/processes/controls/long-transactions.worker';
import { OpsAlerts } from '../../../src/processes/ops-alerts';
import {
  APP_URL,
  connect,
  MAINT_URL,
  OWNER_URL,
  resetDatabase,
  TAGKEYS_URL,
  withOwner,
} from '../../support/db';
import { alertRows, startMaintenance, useMaintenanceEnv } from './ops-harness';

jest.setTimeout(150_000);

const SECRET = 'al15-requete-secrete-7741';
const PASSWORD = 'al15_local';
const CUTTER = 'ledger_tx_cutter';
const EXTRA_ROLES = ['al15_inconnu', 'cashless_app_al15'];
const FUNCTIONS = [
  'long_transaction_candidates()',
  'cut_long_transaction(integer,timestamptz,timestamptz)',
  'ops_terminate_long_transactions()',
];

interface Held {
  client: Client;
  pid: number;
}

const as = (role: string): string => {
  const url = new URL(APP_URL);
  url.username = role;
  url.password = PASSWORD;
  return url.toString();
};

/** Session qui tient une transaction, ses délais de rôle retirés (ce qu'un processus peut faire lui-même). */
async function hold(url: string): Promise<Held> {
  const client = await connect(url);
  client.on('error', () => undefined); // la coupure ferme la connexion : attendu
  await client.query('SET transaction_timeout = 0');
  await client.query('SET idle_in_transaction_session_timeout = 0');
  await client.query('BEGIN');
  const { rows } = await client.query<{ pid: number }>(
    `SELECT pg_backend_pid() AS pid, '${SECRET}'`,
  );
  return { client, pid: rows[0]!.pid };
}

const alive = async (...held: Held[]): Promise<void> => {
  for (const session of held) await expect(session.client.query('SELECT 1')).resolves.toBeDefined();
};

const stamps = async (
  db: Client,
  pid: number,
): Promise<{ backend_start: string; xact_start: string }> => {
  const { rows } = await db.query<{ backend_start: string; xact_start: string }>(
    'SELECT backend_start::text, xact_start::text FROM pg_stat_activity WHERE pid = $1',
    [pid],
  );
  return rows[0]!;
};

const cut = async (db: Client, pid: number, backend: string, xact: string): Promise<boolean> => {
  const { rows } = await db.query<{ cut_long_transaction: boolean }>(
    'SELECT cut_long_transaction($1, $2::timestamptz, $3::timestamptz)',
    [pid, backend, xact],
  );
  return rows[0]!.cut_long_transaction;
};

describe('coupure des transactions de plus de 60 s (ADR-436)', () => {
  let restore: () => void;
  let moduleRef: TestingModule;
  const logged: string[] = [];
  let spy: jest.SpyInstance;
  const sessions = {} as Record<
    'app' | 'tagkeys' | 'maint' | 'owner' | 'unknown' | 'nearName' | 'otherDb' | 'young',
    Held
  >;
  let listed: string[];

  const setOwner = (role: string): Promise<void> =>
    withOwner(async (db) => {
      for (const fn of FUNCTIONS) await db.query(`ALTER FUNCTION ${fn} OWNER TO ${role}`);
    });

  const dropRoles = (): Promise<void> =>
    withOwner(async (db) => {
      for (const role of EXTRA_ROLES) await db.query(`DROP ROLE IF EXISTS ${role}`);
    });

  beforeAll(async () => {
    resetDatabase();
    await dropRoles();
    restore = useMaintenanceEnv();
    moduleRef = await startMaintenance();
    spy = jest.spyOn(Logger.prototype, 'error').mockImplementation((m: unknown) => {
      logged.push(String(m));
    });
    await withOwner(async (db) => {
      const { rows } = await db.query<{ roles: string[] }>(
        'SELECT long_transaction_cut_roles() AS roles',
      );
      listed = rows[0]!.roles;
      await db.query(`CREATE ROLE al15_inconnu LOGIN PASSWORD '${PASSWORD}'`);
      await db.query(`CREATE ROLE cashless_app_al15 LOGIN PASSWORD '${PASSWORD}'`);
    });

    const elsewhere = new URL(APP_URL);
    elsewhere.pathname = '/postgres';
    sessions.app = await hold(APP_URL);
    sessions.tagkeys = await hold(TAGKEYS_URL);
    sessions.maint = await hold(MAINT_URL);
    sessions.owner = await hold(OWNER_URL);
    sessions.unknown = await hold(as('al15_inconnu'));
    sessions.nearName = await hold(as('cashless_app_al15'));
    sessions.otherDb = await hold(elsewhere.toString());
    await new Promise((resolve) => setTimeout(resolve, 61_000));
    sessions.young = await hold(APP_URL);
  });

  afterAll(async () => {
    for (const session of Object.values(sessions))
      await session.client.end().catch(() => undefined);
    await dropRoles();
    spy.mockRestore();
    await moduleRef.close();
    restore();
    resetDatabase();
  });

  it('réglage incomplet : alerte de configuration et aucune coupure', async () => {
    const worker = moduleRef.get(LongTransactionsWorker, { strict: false });
    await withOwner((db) => db.query(`REVOKE cashless_tagkeys FROM ${CUTTER}`));
    try {
      await worker.runOnce(Date.now());
    } finally {
      await withOwner((db) =>
        db.query(`GRANT cashless_tagkeys TO ${CUTTER} WITH INHERIT TRUE, SET FALSE`),
      );
    }
    expect(worker.alarm()).toBe(11);
    const alert = (await alertRows(11)).find((a) => a.check === 'config')!;
    expect(alert).toMatchObject({
      worker: 'long-transactions',
      missing: 'membership:cashless_tagkeys',
    });
    expect(listed).toContain('cashless_tagkeys');
    await alive(...Object.values(sessions));
  });

  it('propriétaire superutilisateur : alerte de configuration et aucune coupure', async () => {
    const { rows: owner } = await withOwner((db) =>
      db.query<{ me: string }>('SELECT current_user::text AS me'),
    );
    await setOwner(owner[0]!.me);
    try {
      await withOwner(async (db) => {
        await db.query('SET ROLE cashless_maint');
        const { rows } = await db.query('SELECT * FROM ops_terminate_long_transactions()');
        expect(rows).toEqual([
          expect.objectContaining({
            pid: null,
            outcome: 'CONFIG',
            application_name: expect.stringMatching(/^owner:superuser/),
          }),
        ]);
      });
    } finally {
      await setOwner(CUTTER);
    }
    await alive(...Object.values(sessions));
  });

  it('PostgreSQL refuse lui-même au rôle de coupure une session hors liste, sans aucune garde', async () => {
    await withOwner(async (db) => {
      await db.query(`SET ROLE ${CUTTER}`);
      for (const session of [sessions.unknown, sessions.nearName, sessions.owner])
        await expect(
          db.query('SELECT pg_terminate_backend($1)', [session.pid]),
        ).rejects.toMatchObject({ code: '42501' });
    });
    await alive(sessions.unknown, sessions.nearName, sessions.owner);
  });

  it('le rôle de coupure voit les sessions de la liste, sans pg_read_all_stats', async () => {
    await withOwner(async (db) => {
      await db.query(`SET ROLE ${CUTTER}`);
      const { rows } = await db.query<{ pid: number; stats: boolean }>(
        `SELECT pid, pg_has_role(current_user, 'pg_read_all_stats', 'MEMBER') AS stats
           FROM long_transaction_candidates()`,
      );
      expect(rows.map((r) => r.pid).sort()).toEqual(
        [sessions.app.pid, sessions.tagkeys.pid, sessions.maint.pid].sort(),
      );
      expect(rows.every((r) => r.stats === false)).toBe(true);
    });
  });

  it('critères : rôle listé, base courante, plus de 60 s ; même processus et même transaction', async () => {
    await withOwner(async (db) => {
      const { rows } = await db.query<{ pid: number }>(
        'SELECT pid FROM long_transaction_candidates()',
      );
      expect(rows.map((r) => r.pid).sort()).toEqual(
        [sessions.app.pid, sessions.tagkeys.pid, sessions.maint.pid].sort(),
      );
      for (const session of [sessions.young, sessions.otherDb, sessions.unknown]) {
        const s = await stamps(db, session.pid);
        expect(await cut(db, session.pid, s.backend_start, s.xact_start)).toBe(false);
      }
      const s = await stamps(db, sessions.app.pid);
      const past = '2000-01-01T00:00:00Z';
      expect(await cut(db, sessions.app.pid, past, s.xact_start)).toBe(false);
      expect(await cut(db, sessions.app.pid, s.backend_start, past)).toBe(false);
    });
    await alive(sessions.app, sessions.young, sessions.otherDb, sessions.unknown);
  });

  it('transaction terminée entre la lecture et la coupure : la session n’est pas coupée', async () => {
    const perso = sessions.tagkeys;
    await withOwner(async (db) => {
      await db.query('BEGIN');
      const before = await stamps(db, perso.pid); // fige pg_stat_activity pour cette transaction
      await perso.client.query('COMMIT');
      await perso.client.query('BEGIN');
      expect(await cut(db, perso.pid, before.backend_start, before.xact_start)).toBe(false);
      await db.query('ROLLBACK');
    });
    await alive(perso);
  });

  it('le travail coupe la seule session applicative longue, jamais la sienne, puis alerte sans requête', async () => {
    // Le travailleur parle à la base par la vieille session de surveillance : rôle listé, plus de
    // 60 s, et pourtant jamais coupée puisque c'est elle qui appelle.
    const real = moduleRef.get(OpsAlerts, { strict: false });
    const worker = new LongTransactionsWorker(
      { register: () => undefined } as never,
      { withoutTenant: (fn: (c: Client) => unknown) => fn(sessions.maint.client) } as never,
      { get: () => real } as never,
    );
    logged.length = 0;
    await worker.runOnce(Date.now());
    expect(worker.alarm()).toBe(11);

    await expect(sessions.app.client.query('SELECT 1')).rejects.toThrow();
    await alive(
      sessions.maint,
      sessions.tagkeys,
      sessions.young,
      sessions.owner,
      sessions.unknown,
      sessions.nearName,
      sessions.otherDb,
    );
    const alerts = await alertRows(11);
    const done = alerts.filter((a) => a.action !== undefined);
    expect(done).toEqual([
      expect.objectContaining({
        worker: 'long-transactions',
        action: 'TERMINATED',
        pid: sessions.app.pid,
        usename: 'cashless_app',
      }),
    ]);
    expect(Number(done[0]!.xact_seconds)).toBeGreaterThan(60);
    expect(JSON.stringify(alerts) + logged.join('\n')).not.toMatch(/requete-secrete|SELECT/i);
  });

  it('depuis une autre session : la vieille session de surveillance est une cible, elle seule', async () => {
    await withOwner(async (db) => {
      await db.query('SET ROLE cashless_maint');
      const { rows } = await db.query('SELECT * FROM ops_terminate_long_transactions()');
      expect(rows).toEqual([
        expect.objectContaining({ pid: sessions.maint.pid, outcome: 'TERMINATED' }),
      ]);
    });
    await alive(sessions.owner, sessions.unknown, sessions.nearName, sessions.otherDb);
  });
});
