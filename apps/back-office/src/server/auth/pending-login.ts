// Sécurité : connexion en cours (state, nonce, vérificateur PKCE) gardée côté serveur 10 min, lue UNE seule fois.
// Au plus 20 vivantes par adresse (R-05) : la 21e est refusée ('limit'), sans éviction ni effet sur les autres ;
// plafond global de sécurité de 10 000. En base : charge utile chiffrée (AES-256-GCM, AAD = hachage du state).
// Rien de tout cela ne part dans un cookie lisible ni dans un journal. À faire relire par une personne.
import type { Pool } from 'pg';
import { getBoConfig, type SessionKey } from '../config';
import { hashId, openTokens, sealTokens } from '../session/crypto';
import { getSessionPool } from '../session/pool';
import type { Locale } from '@/lib/i18n/locales';

export type PendingPurpose = 'login' | 'reauth';

export interface PendingLogin {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
  locale: Locale;
  purpose: PendingPurpose;
  sessionId?: string;
  createdAt: number;
}

export interface PendingLoginStore {
  /** 'limit' si 20 connexions vivantes existent déjà pour `ip` (ou 10 000 au total) ; aucune éviction. */
  put(p: PendingLogin, ip: string): Promise<'ok' | 'limit'>;
  /** Usage unique : supprime et rend ; au-delà de 10 min ou illisible : undefined. */
  take(state: string): Promise<PendingLogin | undefined>;
}

export const PENDING_PER_IP = 20;
export const PENDING_TTL_MS = 600_000;
export const PENDING_GLOBAL_MAX = 10_000;
const PURGE_BATCH = 500;
/** Verrou consultatif unique : sérialise les insertions pour que les deux plafonds tiennent en concurrence. */
const PUT_LOCK_KEY = 7_401_001;
/** `inet` n'accepte pas 'unknown' : adresse illisible = adresse réservée, plafonnée comme les autres. */
const UNKNOWN_INET = '0.0.0.0';

type Payload = Omit<PendingLogin, 'createdAt' | 'purpose'>;

// --- Mémoire (développement et tests ; refusée en production par la configuration) ---

interface MemoryRow {
  pending: PendingLogin;
  ip: string;
}

declare global {
  var __boPendingLogins: Map<string, MemoryRow> | undefined;
  var __boPgPendingLoginStore: PendingLoginStore | undefined;
}

export function createMemoryPendingLoginStore(
  rows: Map<string, MemoryRow>,
  now: () => number = Date.now,
): PendingLoginStore {
  return {
    async put(p, ip) {
      const t = now();
      for (const [k, v] of rows) if (t - v.pending.createdAt > PENDING_TTL_MS) rows.delete(k);
      if (rows.size >= PENDING_GLOBAL_MAX) return 'limit';
      let count = 0;
      for (const v of rows.values()) if (v.ip === ip) count += 1;
      if (count >= PENDING_PER_IP) return 'limit';
      rows.set(p.state, { pending: { ...p, createdAt: t }, ip });
      return 'ok';
    },
    async take(state) {
      const row = rows.get(state);
      rows.delete(state);
      if (!row || now() - row.pending.createdAt > PENDING_TTL_MS) return undefined;
      return row.pending;
    },
  };
}

// --- PostgreSQL ---

export function createPgPendingLoginStore(opts: {
  pool: Pool;
  keys: SessionKey[];
}): PendingLoginStore {
  const { pool, keys } = opts;
  const ttl = `${PENDING_TTL_MS / 1000} seconds`;
  return {
    async put(p, ip) {
      const key = keys[0];
      if (!key) throw new Error('aucune clé de session');
      const stateHash = hashId(p.state);
      const payload: Payload = {
        state: p.state,
        nonce: p.nonce,
        codeVerifier: p.codeVerifier,
        returnTo: p.returnTo,
        locale: p.locale,
        ...(p.sessionId === undefined ? {} : { sessionId: p.sessionId }),
      };
      const blob = sealTokens(payload, stateHash, key);
      const inet = ip === 'unknown' ? UNKNOWN_INET : ip;
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock($1)', [PUT_LOCK_KEY]);
        await client.query(
          `DELETE FROM pending_login WHERE state_hash IN (
             SELECT state_hash FROM pending_login
             WHERE created_at <= now() - $1::interval LIMIT ${PURGE_BATCH})`,
          [ttl],
        );
        const counts = await client.query<{ per_ip: string; total: string }>(
          `SELECT count(*) FILTER (WHERE client_ip = $1::inet) AS per_ip, count(*) AS total
           FROM pending_login WHERE created_at > now() - $2::interval`,
          [inet, ttl],
        );
        const row = counts.rows[0];
        if (
          !row ||
          Number(row.per_ip) >= PENDING_PER_IP ||
          Number(row.total) >= PENDING_GLOBAL_MAX
        ) {
          await client.query('ROLLBACK');
          return 'limit';
        }
        await client.query(
          `INSERT INTO pending_login (state_hash, client_ip, purpose, session_hash, payload, created_at)
           VALUES ($1, $2::inet, $3, $4, $5, now())`,
          [
            stateHash,
            inet,
            p.purpose,
            p.sessionId === undefined ? null : hashId(p.sessionId),
            blob,
          ],
        );
        await client.query('COMMIT');
        return 'ok';
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },
    async take(state) {
      const stateHash = hashId(state);
      const res = await pool.query<{
        payload: Buffer;
        purpose: PendingPurpose;
        created_ms: string;
        alive: boolean;
      }>(
        `DELETE FROM pending_login WHERE state_hash = $1
         RETURNING payload, purpose,
           (extract(epoch FROM created_at) * 1000)::bigint::text AS created_ms,
           created_at > now() - $2::interval AS alive`,
        [stateHash, ttl],
      );
      const row = res.rows[0];
      if (!row || !row.alive) return undefined;
      // Pas de colonne d'identifiant de clé : on essaie chaque clé (rotation) ; la balise GCM tranche.
      for (const key of keys) {
        try {
          const p = openTokens(row.payload, key.id, stateHash, keys) as Payload;
          return { ...p, purpose: row.purpose, createdAt: Number(row.created_ms) };
        } catch {
          continue;
        }
      }
      return undefined;
    },
  };
}

// L'état vit dans `globalThis` (survit au rechargement à chaud).
export function getPendingLoginStore(): PendingLoginStore {
  const config = getBoConfig();
  if (config.sessionStore === 'memory') {
    globalThis.__boPendingLogins ??= new Map();
    return createMemoryPendingLoginStore(globalThis.__boPendingLogins);
  }
  globalThis.__boPgPendingLoginStore ??= createPgPendingLoginStore({
    pool: getSessionPool(),
    keys: config.sessionKeys,
  });
  return globalThis.__boPgPendingLoginStore;
}
