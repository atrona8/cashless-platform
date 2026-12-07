// Sécurité : pool de connexions de l'application à la base des sessions (rôle cashless_bo_app, droits minimaux).
// Les messages d'erreur et journaux ne contiennent jamais l'URL de connexion. À faire relire par une personne.
import { Pool } from 'pg';
import { getBoConfig } from '../config';

declare global {
  var __boSessionPool: Pool | undefined;
}

export function getSessionPool(): Pool {
  if (!globalThis.__boSessionPool) {
    const url = getBoConfig().sessionDatabaseUrl;
    if (!url) throw new Error('BO_SESSION_DATABASE_URL absente');
    const pool = new Pool({
      connectionString: url,
      max: 10,
      statement_timeout: 5000,
      application_name: 'cashless-back-office',
    });
    pool.on('error', () => {
      console.warn(JSON.stringify({ event: 'bo.session.pool_error' }));
    });
    globalThis.__boSessionPool = pool;
  }
  return globalThis.__boSessionPool;
}
