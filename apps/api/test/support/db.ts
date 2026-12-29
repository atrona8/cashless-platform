// Connexions de test à la base locale (cluster privé, tools/dev-db) : propriétaire, rôle applicatif et rôle de la
// plateforme.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { Client } from 'pg';

// Base visée : `PGDATABASE`, la même variable que `resetDatabase()` (reset-db.sh). Une seule source : poser
// `PGDATABASE=cashless_wpXX` suffit à viser la base du lot pour la recréation ET pour toutes les connexions.
const DATABASE = process.env.PGDATABASE || 'cashless_test';
const LOCAL = `127.0.0.1:5433/${DATABASE}`;
export const OWNER_URL = process.env.DATABASE_URL_OWNER || `postgres://postgres@${LOCAL}`;
export const APP_URL =
  process.env.DATABASE_URL_APP ||
  `postgres://cashless_app:${process.env.CASHLESS_APP_PASSWORD || 'cashless_app_local'}@${LOCAL}`;
export const PLATFORM_URL =
  process.env.DATABASE_URL_PLATFORM ||
  `postgres://cashless_platform:${process.env.CASHLESS_PLATFORM_PASSWORD || 'cashless_platform_local'}@${LOCAL}`;

/** Rôles de base des processus des clés de bracelet (mission bracelets-nfc, post-roles.sql). */
const roleUrl = (variable: string, role: string, passwordVariable: string): string =>
  process.env[variable] ||
  `postgres://${role}:${process.env[passwordVariable] || `${role}_local`}@${LOCAL}`;
export const TAGKEYS_URL = roleUrl(
  'DATABASE_URL_TAGKEYS',
  'cashless_tagkeys',
  'CASHLESS_TAGKEYS_PASSWORD',
);
export const PERSO_URL = roleUrl('DATABASE_URL_PERSO', 'cashless_perso', 'CASHLESS_PERSO_PASSWORD');
export const TAGCHECK_URL = roleUrl(
  'DATABASE_URL_TAGCHECK',
  'cashless_tagcheck',
  'CASHLESS_TAGCHECK_PASSWORD',
);
export const KEYADMIN_URL = roleUrl(
  'DATABASE_URL_KEYADMIN',
  'cashless_keyadmin',
  'CASHLESS_KEYADMIN_PASSWORD',
);

/** Rôles de processus de la mission hors-ligne-snapshots-lots (WP08, post-roles.sql). */
export const MAINT_URL = roleUrl('DATABASE_URL_MAINT', 'cashless_maint', 'CASHLESS_MAINT_PASSWORD');
export const SNAPCONTENT_URL = roleUrl(
  'DATABASE_URL_SNAPCONTENT',
  'cashless_snapcontent',
  'CASHLESS_SNAPCONTENT_PASSWORD',
);
export const SNAPSIGN_URL = roleUrl(
  'DATABASE_URL_SNAPSIGN',
  'cashless_snapsign',
  'CASHLESS_SNAPSIGN_PASSWORD',
);

/** Rôles de la passerelle locale (mission passerelle-locale, WP09/WP10, post-roles.sql § 9). */
export const EDGE_URL = roleUrl('DATABASE_URL_EDGE', 'cashless_edge', 'CASHLESS_EDGE_PASSWORD');
export const EDGEADMIN_URL = roleUrl(
  'DATABASE_URL_EDGEADMIN',
  'cashless_edgeadmin',
  'CASHLESS_EDGEADMIN_PASSWORD',
);

/** Processus notifier (mission 14m, WP07 ; post-roles.sql § 22) : EXECUTE de deux fonctions, aucun droit de table. */
export const NOTIFIER_URL = roleUrl(
  'DATABASE_URL_NOTIFIER',
  'cashless_notifier',
  'CASHLESS_NOTIFIER_PASSWORD',
);

/** Processus vendor-pin (mission 11a, WP03, post-roles.sql § 13). */
export const PIN_URL = roleUrl('DATABASE_URL_PIN', 'cashless_pin', 'CASHLESS_PIN_PASSWORD');

/** Commande d'exploitation reissue-claim-codes (mission 10a, WP04, post-roles.sql § 14). */
export const CLAIMADMIN_URL = roleUrl(
  'DATABASE_URL_CLAIMADMIN',
  'cashless_claimadmin',
  'CASHLESS_CLAIMADMIN_PASSWORD',
);

/**
 * Toutes les connexions de test visent la base que `resetDatabase()` recrée. Une `DATABASE_URL_*` posée à la main vers
 * une autre base (ou oubliée pendant que les autres visent la base du lot) faisait tourner une partie des tests sur
 * `cashless_test` en silence (fiches 5b, 6, 8, 11a, 11b, 14f) : refus au chargement, en nommant la variable.
 */
const TEST_URLS: Readonly<Record<string, string>> = {
  DATABASE_URL_OWNER: OWNER_URL,
  DATABASE_URL_APP: APP_URL,
  DATABASE_URL_PLATFORM: PLATFORM_URL,
  DATABASE_URL_TAGKEYS: TAGKEYS_URL,
  DATABASE_URL_PERSO: PERSO_URL,
  DATABASE_URL_TAGCHECK: TAGCHECK_URL,
  DATABASE_URL_KEYADMIN: KEYADMIN_URL,
  DATABASE_URL_MAINT: MAINT_URL,
  DATABASE_URL_NOTIFIER: NOTIFIER_URL,
  DATABASE_URL_SNAPCONTENT: SNAPCONTENT_URL,
  DATABASE_URL_SNAPSIGN: SNAPSIGN_URL,
  DATABASE_URL_EDGE: EDGE_URL,
  DATABASE_URL_EDGEADMIN: EDGEADMIN_URL,
  DATABASE_URL_PIN: PIN_URL,
  DATABASE_URL_CLAIMADMIN: CLAIMADMIN_URL,
};

/** Rend l'erreur à lever si une URL ne vise pas `database`, sinon `undefined`. Exportée pour son test. */
export function mismatchedTestDatabase(
  urls: Readonly<Record<string, string>>,
  database: string,
): string | undefined {
  for (const [variable, url] of Object.entries(urls)) {
    const target = decodeURIComponent(new URL(url).pathname.slice(1));
    if (target !== database)
      return (
        `${variable} vise la base « ${target} » au lieu de « ${database} » (PGDATABASE) : ` +
        `pose PGDATABASE=${target} ou retire ${variable} (test/support/db.ts la déduit de PGDATABASE)`
      );
  }
  return undefined;
}

const MISMATCH = mismatchedTestDatabase(TEST_URLS, DATABASE);
if (MISMATCH) throw new Error(MISMATCH);

const REPO_ROOT = join(__dirname, '../../../..');

/**
 * Recrée la base de test par les migrations (packages/ledger-sql/scripts/reset-db.sh). Refusée dans la passe
 * parallèle (`SKIP_LATENCY`), où la base est partagée avec les suites voisines (CI de la PR #83).
 */
export function resetDatabase(): void {
  if (process.env.SKIP_LATENCY)
    throw new Error(
      'resetDatabase() pendant la passe parallèle : écarte cette suite dans testPathIgnorePatterns ' +
        '(apps/api/jest.config.cjs) et lance-la seule dans .github/workflows/ledger-tests.yml',
    );
  execFileSync('bash', [join(REPO_ROOT, 'packages/ledger-sql/scripts/reset-db.sh')], {
    cwd: REPO_ROOT,
    stdio: 'ignore',
  });
}

/** Client connecté (à fermer par l'appelant). */
export async function connect(url: string): Promise<Client> {
  const client = new Client({ connectionString: url });
  await client.connect();
  return client;
}

export async function withOwner<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = await connect(OWNER_URL);
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/**
 * Écriture concurrente qui devance une lecture sans verrou (lot 20, cycle 8) : `write` est faite dans une transaction
 * ouverte du propriétaire, `start` est lancé, et l'écriture n'est validée qu'une fois qu'une session du rôle `waiter`
 * attend un verrou sur une instruction qui contient `statement`. Rend le résultat de `start`.
 */
export async function commitWhileWaiting<T>(
  write: { sql: string; params: unknown[]; before?: string; after?: string },
  waiter: { role: string; statement: string },
  start: () => PromiseLike<T>,
): Promise<T> {
  const holder = await connect(OWNER_URL);
  try {
    await holder.query('BEGIN');
    if (write.before) await holder.query(write.before);
    await holder.query(write.sql, write.params);
    if (write.after) await holder.query(write.after);
    const pending = Promise.resolve(start());
    pending.catch(() => undefined);
    for (let waited = 0; ; waited += 20) {
      const { rows } = await withOwner((db) =>
        db.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM pg_stat_activity WHERE usename = $1 AND wait_event_type = 'Lock' AND position($2 in query) > 0`,
          [waiter.role, waiter.statement],
        ),
      );
      if (rows[0]!.n > 0) break;
      if (waited >= 10_000)
        throw new Error(
          `aucune session ${waiter.role} n'attend le verrou de « ${waiter.statement} »`,
        );
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    await holder.query('COMMIT');
    return await pending;
  } finally {
    await holder.query('ROLLBACK').catch(() => undefined);
    await holder.end();
  }
}
