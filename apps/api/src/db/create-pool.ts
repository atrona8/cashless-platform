// SEULE fabrique de pools PostgreSQL de l'API (charte NODE-1 et NODE-2 ; test/unit/architecture.spec.ts).
//
// Une connexion perdue (redémarrage ou bascule de PostgreSQL, `pg_terminate_backend`, délai du rôle comme
// `idle_in_transaction_session_timeout`) émet `error` sur son client. Sans écouteur, Node arrête le processus :
//   - connexion au repos : `pg-pool` relaie l'erreur sur le pool, d'où l'écouteur du pool ;
//   - connexion prise par une transaction : `pg-pool` a retiré son écouteur, d'où celui posé sur chaque client.
// L'erreur n'est pas masquée : la requête en cours est rejetée, et `pg-pool` ne réutilise jamais ce client.
import { Pool, type PoolConfig } from 'pg';
import type { AppConfig } from '../config/config';

/** Premier essai TCP keepalive : une connexion morte sans fermeture (hôte disparu) finit par être détectée. */
const KEEP_ALIVE_DELAY_MS = 10_000;

export interface ApiPoolOptions extends Pick<PoolConfig, 'max'> {
  /** Nom du pool dans le journal. */
  name: string;
  connectionString: string;
  /** Attente maximale d'une connexion ; `DB_CONNECT_TIMEOUT_MS` par défaut. */
  connectTimeoutMs?: number;
}

export function createPool(
  config: Pick<AppConfig, 'dbConnectTimeoutMs'>,
  { name, connectionString, max, connectTimeoutMs }: ApiPoolOptions,
): Pool {
  const pool = new Pool({
    connectionString,
    max,
    connectionTimeoutMillis: connectTimeoutMs ?? config.dbConnectTimeoutMs,
    keepAlive: true,
    keepAliveInitialDelayMillis: KEEP_ALIVE_DELAY_MS,
  });
  // Déjà journalisée par l'écouteur du client : celui-ci évite seulement l'arrêt du processus.
  pool.on('error', () => undefined);
  pool.on('connect', (client) => {
    let logged = false;
    client.on('error', (error: Error & { code?: string }) => {
      // Une coupure émet souvent deux erreurs (message du serveur, puis fermeture) : une seule ligne.
      if (logged) return;
      logged = true;
      // Jamais le message ni la chaîne de connexion : le code (SQLSTATE ou réseau) suffit.
      console.error(
        JSON.stringify({
          level: 'error',
          event: 'DB_CONNECTION_LOST',
          pool: name,
          code: error.code ?? 'CONNECTION_CLOSED',
        }),
      );
    });
  });
  return pool;
}
