// Sécurité : interface du magasin des sessions du personnel ; les jetons restent côté serveur (NFR-001).
// Identifiant de 256 bits aléatoires, inactivité et durée absolue de 12 h. À faire relire par une personne.
import { getBoConfig } from '../config';
import { createMemorySessionStore } from './memory-store';
import { createPgSessionStore } from './pg-store';
import { getSessionPool } from './pool';

export { isSessionAlive } from './alive';

export interface StaffSession {
  id: string; // identifiant du cookie (en clair en mémoire seulement ; haché en base)
  subject: string;
  createdAt: number; // ms epoch ; durée absolue 12 h
  lastSeenAt: number; // inactivité
  authTime: number; // ms epoch ; auth_time du dernier jeton d'identité
  accessToken: string;
  accessTokenExpiresAt: number;
  refreshToken?: string;
  idToken?: string;
}

export interface SessionStore {
  create(data: Omit<StaffSession, 'id' | 'createdAt' | 'lastSeenAt'>): Promise<StaffSession>;
  /** Touche lastSeenAt ; supprime la session morte (inactivité ou 12 h) et rend undefined. */
  get(id: string): Promise<StaffSession | undefined>;
  update(
    id: string,
    patch: Partial<Omit<StaffSession, 'id' | 'createdAt' | 'subject'>>,
  ): Promise<void>;
  delete(id: string): Promise<void>;
}

declare global {
  var __boSessions: Map<string, StaffSession> | undefined;
  var __boPgSessionStore: SessionStore | undefined;
}

// L'état vit dans `globalThis` (survit au rechargement à chaud) ; l'objet qui le manipule est léger.
export function getSessionStore(): SessionStore {
  const config = getBoConfig();
  if (config.sessionStore === 'memory') {
    globalThis.__boSessions ??= new Map();
    return createMemorySessionStore({
      idleMinutes: () => getBoConfig().sessionIdleMinutes,
      sessions: globalThis.__boSessions,
    });
  }
  globalThis.__boPgSessionStore ??= createPgSessionStore({
    pool: getSessionPool(),
    keys: config.sessionKeys,
    idleMinutes: config.sessionIdleMinutes,
  });
  return globalThis.__boPgSessionStore;
}
