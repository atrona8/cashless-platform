// Sécurité : configuration du serveur du back-office ; refuse le démarrage en production avec un faux (C-003, R-08).
// Les messages d'erreur nomment la variable, jamais sa valeur. À faire relire par une personne.

export interface BoConfig {
  env: 'development' | 'test' | 'production'; // BO_ENV, obligatoire
  publicUrl: string; // BO_PUBLIC_URL, origine du back-office
  apiBaseUrl: string; // BO_API_BASE_URL, sans / final
  oidcIssuer: string; // BO_OIDC_ISSUER
  oidcClientId: string; // BO_OIDC_CLIENT_ID
  oidcClientSecret: string; // BO_OIDC_CLIENT_SECRET
  sessionIdleMinutes: number; // BO_SESSION_IDLE_MINUTES, 5 à 240, défaut 30
  sessionStore: 'pg' | 'memory'; // BO_SESSION_STORE, défaut pg ; memory refusé en production
  sessionDatabaseUrl?: string; // BO_SESSION_DATABASE_URL, postgres://, obligatoire si pg
  sessionKeys: SessionKey[]; // BO_SESSION_KEYS, k1:<base64 32 octets>[,k2:…] ; la première chiffre
  trustedProxyHops: number; // BO_TRUSTED_PROXY_HOPS, entier 0 à 5, défaut 0 ; ≥ 1 exigé en production
}

export interface SessionKey {
  id: string;
  key: Buffer;
}

/** Durée absolue d'une session (12 h après la connexion, même active) : non configurable. */
export const SESSION_ABSOLUTE_HOURS = 12;

/** Identifiant de la clé de démonstration, refusée en production. */
export const DEMO_SESSION_KEY_ID = 'k0';

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

// Secret de démonstration public de `tools/keycloak/.env.example` (CASHLESS_BO_CLIENT_SECRET) :
// refusé en production. À tenir identique à ce fichier.
export const DEMO_CLIENT_SECRET = 'secret-demo-back-office-publique-2026';

const ENVS = ['development', 'test', 'production'] as const;

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name];
  if (value === undefined || value.trim() === '') {
    throw new ConfigError(`Variable obligatoire absente : ${name}`);
  }
  return value.trim();
}

function parseUrl(name: string, value: string): URL {
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('schéma');
    return url;
  } catch {
    throw new ConfigError(`${name} n'est pas une URL http(s) valide`);
  }
}

function isLoopbackOrUnspecifiedV4(a: number, b: number, c: number, d: number): boolean {
  return a === 127 || (a === 0 && b === 0 && c === 0 && d === 0);
}

function isTestHost(hostname: string): boolean {
  // Sans crochets ni point(s) final(s) : `localhost.` et `kc.test.` valent `localhost` et `kc.test`.
  const host = hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.+$/, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.test') ||
    host.endsWith('.local')
  ) {
    return true;
  }
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (v4) {
    const [a, b, c, d] = v4.slice(1).map(Number) as [number, number, number, number];
    return isLoopbackOrUnspecifiedV4(a, b, c, d);
  }
  if (host === '::' || host === '::1') return true;
  // IPv4 mappée en IPv6 : `::ffff:7f00:1` (forme normalisée par URL) ou `::ffff:127.0.0.1`.
  const mappedHex = /^(?:0:0:0:0:0|:):ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(host);
  if (mappedHex) {
    const hi = parseInt(mappedHex[1] as string, 16);
    const lo = parseInt(mappedHex[2] as string, 16);
    return isLoopbackOrUnspecifiedV4(hi >> 8, hi & 255, lo >> 8, lo & 255);
  }
  const mappedDot = /^::ffff:(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (mappedDot) {
    const [a, b, c, d] = mappedDot.slice(1).map(Number) as [number, number, number, number];
    return isLoopbackOrUnspecifiedV4(a, b, c, d);
  }
  return false;
}

// Aucune valeur de clé ni d'URL dans les messages d'erreur.
function parseSessionKeys(raw: string | undefined): SessionKey[] {
  if (raw === undefined || raw.trim() === '') return [];
  const keys: SessionKey[] = [];
  for (const part of raw.split(',')) {
    const sep = part.indexOf(':');
    const id = sep < 0 ? '' : part.slice(0, sep).trim();
    const b64 = sep < 0 ? '' : part.slice(sep + 1).trim();
    if (!/^[A-Za-z0-9_-]+$/.test(id) || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(b64)) {
      throw new ConfigError('BO_SESSION_KEYS : format attendu k1:<base64>[,k2:<base64>]');
    }
    const key = Buffer.from(b64, 'base64');
    if (key.length !== 32) {
      throw new ConfigError(`BO_SESSION_KEYS : la clé ${id} doit décoder en exactement 32 octets`);
    }
    if (keys.some((k) => k.id === id)) {
      throw new ConfigError(`BO_SESSION_KEYS : identifiant de clé en double (${id})`);
    }
    keys.push({ id, key });
  }
  return keys;
}

export function loadBoConfig(env: NodeJS.ProcessEnv = process.env): BoConfig {
  const boEnv = required(env, 'BO_ENV');
  if (!(ENVS as readonly string[]).includes(boEnv)) {
    throw new ConfigError('BO_ENV doit valoir development, test ou production');
  }
  const mode = boEnv as BoConfig['env'];

  const publicUrl = parseUrl('BO_PUBLIC_URL', required(env, 'BO_PUBLIC_URL'));
  const apiBase = parseUrl('BO_API_BASE_URL', required(env, 'BO_API_BASE_URL'));
  const issuer = parseUrl('BO_OIDC_ISSUER', required(env, 'BO_OIDC_ISSUER'));
  const oidcClientId = required(env, 'BO_OIDC_CLIENT_ID');
  const oidcClientSecret = required(env, 'BO_OIDC_CLIENT_SECRET');

  let sessionIdleMinutes = 30;
  const rawIdle = env.BO_SESSION_IDLE_MINUTES;
  if (rawIdle !== undefined && rawIdle.trim() !== '') {
    sessionIdleMinutes = Number(rawIdle);
    if (
      !Number.isInteger(sessionIdleMinutes) ||
      sessionIdleMinutes < 5 ||
      sessionIdleMinutes > 240
    ) {
      throw new ConfigError('BO_SESSION_IDLE_MINUTES doit être un entier de 5 à 240');
    }
  }

  const rawStore = env.BO_SESSION_STORE?.trim() || 'pg';
  if (rawStore !== 'pg' && rawStore !== 'memory') {
    throw new ConfigError('BO_SESSION_STORE doit valoir pg ou memory');
  }
  const sessionStore: 'pg' | 'memory' = rawStore;
  const sessionKeys = parseSessionKeys(env.BO_SESSION_KEYS);
  const rawDbUrl = env.BO_SESSION_DATABASE_URL?.trim();
  if (sessionStore === 'pg') {
    if (!rawDbUrl) throw new ConfigError('Variable obligatoire absente : BO_SESSION_DATABASE_URL');
    if (!/^postgres(ql)?:\/\//.test(rawDbUrl)) {
      throw new ConfigError("BO_SESSION_DATABASE_URL n'est pas une URL postgres://");
    }
    if (sessionKeys.length === 0) {
      throw new ConfigError('Variable obligatoire absente : BO_SESSION_KEYS');
    }
  }

  let trustedProxyHops = 0;
  const rawHops = env.BO_TRUSTED_PROXY_HOPS;
  if (rawHops !== undefined && rawHops.trim() !== '') {
    trustedProxyHops = /^\d+$/.test(rawHops.trim()) ? Number(rawHops) : NaN;
    if (!Number.isInteger(trustedProxyHops) || trustedProxyHops > 5) {
      throw new ConfigError('BO_TRUSTED_PROXY_HOPS doit être un entier de 0 à 5');
    }
  }

  if (mode === 'production') {
    if (sessionStore === 'memory') {
      throw new ConfigError('BO_SESSION_STORE=memory est refusé en production');
    }
    if (sessionKeys.some((k) => k.id === DEMO_SESSION_KEY_ID)) {
      throw new ConfigError(
        'BO_SESSION_KEYS contient la clé de démonstration, refusée en production',
      );
    }
    for (const [name, url] of [
      ['BO_PUBLIC_URL', publicUrl],
      ['BO_API_BASE_URL', apiBase],
      ['BO_OIDC_ISSUER', issuer],
    ] as const) {
      if (url.protocol !== 'https:')
        throw new ConfigError(`${name} doit être en https en production`);
    }
    for (const [name, url] of [
      ['BO_PUBLIC_URL', publicUrl],
      ['BO_API_BASE_URL', apiBase],
      ['BO_OIDC_ISSUER', issuer],
    ] as const) {
      if (isTestHost(url.hostname)) {
        throw new ConfigError(`${name} vise un hôte de test, refusé en production`);
      }
    }
    const testVar = Object.keys(env).find((k) => k.startsWith('BO_TEST_'));
    if (testVar) throw new ConfigError(`Variable de test présente en production : ${testVar}`);
    if (oidcClientSecret.length < 32) {
      throw new ConfigError(
        'BO_OIDC_CLIENT_SECRET doit compter au moins 32 caractères en production',
      );
    }
    if (oidcClientSecret === DEMO_CLIENT_SECRET) {
      throw new ConfigError(
        'BO_OIDC_CLIENT_SECRET est le secret de démonstration, refusé en production',
      );
    }
    // Décision du porteur (04/12/2026) : sans proxy de tête, x-real-ip est forgeable et le plafond par
    // adresse ne vaut rien ; le back-office se déploie derrière un proxy qui pose X-Forwarded-For.
    if (trustedProxyHops < 1) {
      throw new ConfigError(
        'BO_TRUSTED_PROXY_HOPS doit valoir au moins 1 en production (proxy de tête obligatoire)',
      );
    }
  }

  return {
    env: mode,
    publicUrl: publicUrl.origin,
    apiBaseUrl: apiBase.href.replace(/\/+$/, ''),
    oidcIssuer: issuer.href,
    oidcClientId,
    oidcClientSecret,
    sessionIdleMinutes,
    sessionStore,
    sessionDatabaseUrl: rawDbUrl || undefined,
    sessionKeys,
    trustedProxyHops,
  };
}

let cached: BoConfig | undefined;

export function getBoConfig(): BoConfig {
  cached ??= loadBoConfig();
  return cached;
}

/** Réservé aux tests : oublie la configuration mémorisée. */
export function resetBoConfigForTests(): void {
  cached = undefined;
}
