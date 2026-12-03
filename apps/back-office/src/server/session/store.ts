// Sécurité : magasin des sessions du personnel ; les jetons restent ici, jamais dans le navigateur (NFR-001).
// Identifiant de 256 bits aléatoires, expiration par inactivité. À faire relire par une personne.
import { randomBytes } from 'node:crypto';
import { getBoConfig } from '../config';

export interface StaffSession {
  id: string;
  createdAt: number;
  lastSeenAt: number;
  accessToken: string;
  accessTokenExpiresAt: number;
  refreshToken?: string;
  idToken?: string;
  subject: string;
}

export interface SessionStore {
  create(data: Omit<StaffSession, 'id' | 'createdAt' | 'lastSeenAt'>): StaffSession;
  get(id: string): StaffSession | undefined;
  update(id: string, patch: Partial<Omit<StaffSession, 'id'>>): void;
  delete(id: string): void;
}

export const MAX_SESSIONS = 10_000;

export interface StoreOptions {
  idleMinutes: () => number;
  now?: () => number;
  maxSessions?: number;
  sessions?: Map<string, StaffSession>;
}

export function createSessionStore(options: StoreOptions): SessionStore {
  const now = options.now ?? Date.now;
  const max = options.maxSessions ?? MAX_SESSIONS;
  const sessions = options.sessions ?? new Map<string, StaffSession>();
  const isDead = (s: StaffSession): boolean =>
    now() - s.lastSeenAt > options.idleMinutes() * 60_000;

  return {
    create(data) {
      for (const [id, s] of sessions) if (isDead(s)) sessions.delete(id);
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
      return session;
    },
    get(id) {
      const s = sessions.get(id);
      if (!s) return undefined;
      if (isDead(s)) {
        sessions.delete(id);
        return undefined;
      }
      s.lastSeenAt = now();
      return s;
    },
    update(id, patch) {
      const s = sessions.get(id);
      if (s) Object.assign(s, patch, { id: s.id });
    },
    delete(id) {
      sessions.delete(id);
    },
  };
}

declare global {
  var __boSessions: Map<string, StaffSession> | undefined;
}

// L'état vit dans `globalThis` (survit au rechargement à chaud) ; l'objet qui le manipule est léger.
export function getSessionStore(): SessionStore {
  globalThis.__boSessions ??= new Map();
  return createSessionStore({
    idleMinutes: () => getBoConfig().sessionIdleMinutes,
    sessions: globalThis.__boSessions,
  });
}
