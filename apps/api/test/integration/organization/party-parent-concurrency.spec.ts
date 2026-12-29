// Mission AL, WP03 (migration 0150 ; SPEC §3.1, ADR-284, AL-005) : la garde du parent d'un
// commerçant tient entre deux sessions concurrentes de `cashless_app`, à la création comme au
// rattachement, dans les deux ordres. `cashless_app` est le seul rôle applicatif qui écrit un
// commerçant : le dernier cas tient la plateforme à l'écart.
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { APP_URL, PLATFORM_URL, connect, withOwner } from '../../support/db';

interface World {
  operator: string;
  organizer: string;
  /** Commerçant rattaché à un second organisateur, à déplacer sous `organizer`. */
  merchant: string;
}

async function world(): Promise<World> {
  const w = { operator: randomUUID(), organizer: randomUUID(), merchant: randomUUID() };
  const other = randomUUID();
  await withOwner(async (db) => {
    await db.query(
      `INSERT INTO party (id, kind, legal_name, country_code)
       VALUES ($1, 'OPERATOR', 'Prestataire concurrence', 'SN')`,
      [w.operator],
    );
    await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.operator]);
    await db.query(
      `INSERT INTO party (id, kind, operator_id, legal_name, country_code)
       VALUES ($1, 'ORGANIZER', $2, 'Organisateur concurrence', 'SN'),
              ($3, 'ORGANIZER', $2, 'Autre organisateur', 'SN')`,
      [w.organizer, w.operator, other],
    );
    await db.query(
      `INSERT INTO party (id, kind, operator_id, parent_id, legal_name)
       VALUES ($1, 'MERCHANT', $2, $3, 'Commerçant à déplacer')`,
      [w.merchant, w.operator, other],
    );
  });
  return w;
}

/** Session de l'API, transaction ouverte sur le prestataire. */
async function session(w: World): Promise<Client> {
  const db = await connect(APP_URL);
  await db.query('BEGIN');
  await db.query(`SELECT set_config('app.operator_id', $1, true)`, [w.operator]);
  return db;
}

const addMerchant = (db: Client, w: World) =>
  db.query(
    `INSERT INTO party (kind, operator_id, parent_id, legal_name)
     VALUES ('MERCHANT', $1, $2, 'Commerçant concurrent')`,
    [w.operator, w.organizer],
  );
const attachMerchant = (db: Client, w: World) =>
  db.query(`UPDATE party SET parent_id = $1 WHERE id = $2`, [w.organizer, w.merchant]);
const requalify = (db: Client, w: World) =>
  db.query(`UPDATE party SET kind = 'THIRD_PARTY' WHERE id = $1`, [w.organizer]);

const isWaiting = (pid: number) =>
  withOwner(async (db) => {
    const { rowCount } = await db.query(
      `SELECT 1 FROM pg_stat_activity WHERE pid = $1 AND wait_event_type = 'Lock'`,
      [pid],
    );
    return rowCount === 1;
  });

/**
 * `first` écrit sans valider ; `second` part ; dès qu'il attend un verrou (ou qu'il a fini, faute
 * de verrou), `first` valide. Rend le code SQL de `second` (`ok` s'il a validé) et dit s'il a
 * attendu.
 */
async function race(
  w: World,
  first: (db: Client, w: World) => Promise<unknown>,
  second: (db: Client, w: World) => Promise<unknown>,
): Promise<{ code: string; waited: boolean }> {
  const a = await session(w);
  const b = await session(w);
  try {
    const { rows } = await b.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
    await first(a, w);
    let done = false;
    const pending = second(b, w)
      .then(() => b.query('COMMIT'))
      .then(
        () => 'ok',
        (error: { code: string }) => error.code,
      )
      .finally(() => {
        done = true;
      });
    let waited = false;
    for (let elapsed = 0; !done && !(waited = await isWaiting(rows[0]!.pid)); elapsed += 20) {
      if (elapsed > 10_000) throw new Error('seconde session ni terminée ni en attente');
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    await a.query('COMMIT');
    return { code: await pending, waited };
  } finally {
    await a.end();
    await b.end();
  }
}

/** Commerçants dont le parent n'est pas un organisateur : doit rester à zéro. */
const broken = (w: World) =>
  withOwner(async (db) => {
    await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.operator]);
    const { rows } = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM party m JOIN party p ON p.id = m.parent_id
        WHERE m.kind = 'MERCHANT' AND p.id = $1 AND p.kind <> 'ORGANIZER'`,
      [w.organizer],
    );
    return rows[0]!.n;
  });

describe('parent d’un commerçant : écritures concurrentes (0150)', () => {
  it.each([
    ['création', addMerchant],
    ['rattachement', attachMerchant],
  ])('%s d’abord, requalification ensuite : elle est refusée', async (_, write) => {
    const w = await world();
    expect(await race(w, write, requalify)).toEqual({ code: 'CL001', waited: true });
    expect(await broken(w)).toBe(0);
  });

  it.each([
    ['création', addMerchant],
    ['rattachement', attachMerchant],
  ])('requalification d’abord, %s ensuite : le commerçant est refusé', async (_, write) => {
    const w = await world();
    expect(await race(w, requalify, write)).toEqual({ code: 'CL001', waited: true });
    expect(await broken(w)).toBe(0);
  });

  it('créations simultanées sous un organisateur : ni attente ni interblocage', async () => {
    const w = await world();
    const sessions = await Promise.all(Array.from({ length: 8 }, () => session(w)));
    try {
      // Toutes les transactions restent ouvertes pendant que les autres écrivent.
      for (const db of sessions) await addMerchant(db, w);
      await Promise.all(sessions.map((db) => addMerchant(db, w)));
      await Promise.all(sessions.map((db) => db.query('COMMIT')));
    } finally {
      await Promise.all(sessions.map((db) => db.end()));
    }
    await withOwner(async (db) => {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.operator]);
      const { rows } = await db.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM party WHERE parent_id = $1`,
        [w.organizer],
      );
      expect(rows[0]!.n).toBe(16);
    });
  }, 30_000);

  it('la plateforme ne crée ni ne déplace un commerçant (comme avant)', async () => {
    const w = await world();
    const db = await connect(PLATFORM_URL);
    try {
      await db.query(`SELECT set_config('app.operator_id', $1, false)`, [w.operator]);
      await expect(addMerchant(db, w)).rejects.toMatchObject({ code: 'CL001' });
      await expect(attachMerchant(db, w)).rejects.toMatchObject({ code: '42501' });
    } finally {
      await db.end();
    }
  });
});
