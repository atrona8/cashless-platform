// Sécurité : magasin des sessions en mémoire (développement et tests seulement ; refusé en production par la
// configuration). Mêmes règles que le magasin PostgreSQL : inactivité et durée absolue de 12 h.
import { randomBytes } from 'node:crypto';
import { isSessionAlive } from './alive';
import type { SessionStore, StaffSession } from './store';

export const MAX_SESSIONS = 10_000;

export interface MemoryStoreOptions {
  idleMinutes: () => number;
  now?: () => number;
  maxSessions?: number;
  sessions?: Map<string, StaffSession>;
}

export function createMemorySessionStore(options: MemoryStoreOptions): SessionStore {
  const now = options.now ?? Date.now;
  const max = options.maxSessions ?? MAX_SESSIONS;
  const sessions = options.sessions ?? new Map<string, StaffSession>();
  const alive = (s: StaffSession): boolean => isSessionAlive(s, now(), options.idleMinutes());

  return {
    async create(data) {
      for (const [id, s] of sessions) if (!alive(s)) sessions.delete(id);
      while (sessions.size >= max) {
        const oldest = sessions.keys().next().value;
        if (oldest === undefined) break;
        sessions.delete(oldest);
        console.warn(JSON.stringify({ event: 'bo.session.evicted', reason: 'limit' }));
      }
      const t = now();
      const session: StaffSession = {
        ...data,
        id: randomBytes(32).toString('base64url'),
        createdAt: t,
        lastSeenAt: t,
      };
      sessions.set(session.id, session);
      return { ...session };
    },
    async get(id) {
      const s = sessions.get(id);
      if (!s) return undefined;
      if (!alive(s)) {
        sessions.delete(id);
        return undefined;
      }
      s.lastSeenAt = now();
      return { ...s };
    },
    async update(id, patch) {
      const s = sessions.get(id);
      if (!s) return;
      // createdAt, id et subject ne changent jamais (même si un appelant non typé les passe).
      const { id: _i, createdAt: _c, subject: _s, ...safe } = patch as Partial<StaffSession>;
      for (const [k, v] of Object.entries(safe)) {
        if (v !== undefined) (s as unknown as Record<string, unknown>)[k] = v;
      }
    },
    async delete(id) {
      sessions.delete(id);
    },
  };
}
