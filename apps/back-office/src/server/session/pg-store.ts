// Sécurité : magasin des sessions en base PostgreSQL. L'identifiant du cookie n'est jamais stocké (SHA-256) ;
// les jetons sont chiffrés AES-256-GCM avec l'identifiant haché en données associées. Requêtes toutes
// paramétrées, aucun SQL construit par concaténation ; aucun journal ne porte identifiant, jeton ni clé.
// Une session morte (inactivité ou 12 h) est supprimée dans le même appel. À faire relire par une personne.
import { randomBytes } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { SessionKey } from '../config';
import { isSessionAlive, SESSION_ABSOLUTE_MS } from './alive';
import { hashId, openTokens, sealTokens } from './crypto';
import type { SessionStore, StaffSession } from './store';

export const PURGE_BATCH = 500;

export interface PgStoreOptions {
  pool: Pool;
  keys: SessionKey[];
  idleMinutes: number;
  now?: () => number;
}

interface Row {
  subject: string;
  created_ms: string;
  last_seen_ms: string;
  auth_ms: string;
  tokens: Buffer;
  key_id: string;
}

type Tokens = Pick<
  StaffSession,
  'accessToken' | 'accessTokenExpiresAt' | 'refreshToken' | 'idToken'
>;

const COLUMNS = `subject,
  (extract(epoch from created_at) * 1000)::bigint AS created_ms,
  (extract(epoch from last_seen_at) * 1000)::bigint AS last_seen_ms,
  (extract(epoch from auth_time) * 1000)::bigint AS auth_ms,
  tokens, key_id`;

// Vivante : créée il y a moins de 12 h ET vue il y a moins de $2 ms (paramètres : id_hash, borne, borne).
const LIVE = `created_at > to_timestamp($2::double precision / 1000)
  AND last_seen_at > to_timestamp($3::double precision / 1000)`;

function warn(event: string): void {
  console.warn(JSON.stringify({ event }));
}

export function createPgSessionStore(options: PgStoreOptions): SessionStore {
  const { pool, keys } = options;
  const now = options.now ?? Date.now;
  const [writeKey] = keys;
  if (!writeKey) throw new Error('aucune clé de session');
  const idleMs = options.idleMinutes * 60_000;
  const bounds = (t: number): [number, number] => [t - SESSION_ABSOLUTE_MS, t - idleMs];

  function toSession(id: string, hash: Buffer, row: Row): StaffSession {
    const tokens = openTokens(row.tokens, row.key_id, hash, keys) as Tokens;
    return {
      id,
      subject: row.subject,
      createdAt: Number(row.created_ms),
      lastSeenAt: Number(row.last_seen_ms),
      authTime: Number(row.auth_ms),
      accessToken: tokens.accessToken,
      accessTokenExpiresAt: tokens.accessTokenExpiresAt,
      refreshToken: tokens.refreshToken,
      idToken: tokens.idToken,
    };
  }

  const remove = async (hash: Buffer): Promise<void> => {
    await pool.query('DELETE FROM staff_session WHERE id_hash = $1', [hash]);
  };

  return {
    async create(data) {
      const t = now();
      const id = randomBytes(32).toString('base64url');
      const hash = hashId(id);
      const [absoluteBound, idleBound] = bounds(t);
      // Purge bornée des lignes mortes ; un échec de purge n'empêche pas la connexion.
      try {
        await pool.query(
          `DELETE FROM staff_session WHERE id_hash IN (
             SELECT id_hash FROM staff_session
             WHERE created_at <= to_timestamp($1::double precision / 1000)
                OR last_seen_at <= to_timestamp($2::double precision / 1000)
             LIMIT ${PURGE_BATCH})`,
          [absoluteBound, idleBound],
        );
      } catch {
        warn('bo.session.purge_failed');
      }
      const blob = sealTokens(
        {
          accessToken: data.accessToken,
          accessTokenExpiresAt: data.accessTokenExpiresAt,
          refreshToken: data.refreshToken,
          idToken: data.idToken,
        } satisfies Tokens,
        hash,
        writeKey,
      );
      await pool.query(
        `INSERT INTO staff_session (id_hash, subject, created_at, last_seen_at, auth_time, tokens, key_id)
         VALUES ($1, $2, to_timestamp($3::double precision / 1000),
                 to_timestamp($3::double precision / 1000),
                 to_timestamp($4::double precision / 1000), $5, $6)`,
        [hash, data.subject, t, data.authTime, blob, writeKey.id],
      );
      return { ...data, id, createdAt: t, lastSeenAt: t };
    },

    async get(id) {
      const hash = hashId(id);
      const t = now();
      const [absoluteBound, idleBound] = bounds(t);
      const { rows } = await pool.query<Row>(
        `UPDATE staff_session SET last_seen_at = to_timestamp($4::double precision / 1000)
         WHERE id_hash = $1 AND ${LIVE}
         RETURNING ${COLUMNS}`,
        [hash, absoluteBound, idleBound, t],
      );
      const row = rows[0];
      if (!row) {
        await remove(hash); // absente ou morte : suppression dans le même appel
        return undefined;
      }
      try {
        const session = toSession(id, hash, row);
        if (!isSessionAlive({ ...session, lastSeenAt: t }, t, options.idleMinutes)) {
          await remove(hash);
          return undefined;
        }
        return { ...session, lastSeenAt: t };
      } catch {
        warn('bo.session.decrypt_failed');
        await remove(hash);
        return undefined;
      }
    },

    async update(id, patch) {
      const hash = hashId(id);
      const t = now();
      const [absoluteBound, idleBound] = bounds(t);
      let client: PoolClient | undefined;
      try {
        client = await pool.connect();
        await client.query('BEGIN');
        const { rows } = await client.query<Row>(
          `SELECT ${COLUMNS} FROM staff_session WHERE id_hash = $1 AND ${LIVE} FOR UPDATE`,
          [hash, absoluteBound, idleBound],
        );
        const row = rows[0];
        if (!row) {
          await client.query('ROLLBACK');
          return;
        }
        // createdAt, id et subject ne changent jamais (même si un appelant non typé les passe).
        const { id: _i, createdAt: _c, subject: _s, ...safe } = patch as Partial<StaffSession>;
        const current = toSession(id, hash, row);
        const next: StaffSession = { ...current };
        for (const [k, v] of Object.entries(safe)) {
          if (v !== undefined) (next as unknown as Record<string, unknown>)[k] = v;
        }
        const blob = sealTokens(
          {
            accessToken: next.accessToken,
            accessTokenExpiresAt: next.accessTokenExpiresAt,
            refreshToken: next.refreshToken,
            idToken: next.idToken,
          } satisfies Tokens,
          hash,
          writeKey,
        );
        await client.query(
          `UPDATE staff_session
           SET tokens = $2, key_id = $3, auth_time = to_timestamp($4::double precision / 1000),
               last_seen_at = to_timestamp($5::double precision / 1000)
           WHERE id_hash = $1`,
          [hash, blob, writeKey.id, next.authTime, next.lastSeenAt],
        );
        await client.query('COMMIT');
      } catch (err) {
        try {
          await client?.query('ROLLBACK');
        } catch {
          // connexion déjà perdue
        }
        // Blob illisible : la session est supprimée, sans exception vers l'appelant ; panne de base : relancée.
        if (
          err instanceof Error &&
          /^(clé de session|blob de jetons|déchiffrement)/.test(err.message)
        ) {
          warn('bo.session.decrypt_failed');
          await remove(hash);
          return;
        }
        throw err;
      } finally {
        client?.release();
      }
    },

    async delete(id) {
      await remove(hashId(id));
    },
  };
}
