// Réauthentification (NFR-003) et plafond de connexions en cours : parcours complet par les routes, magasins en
// mémoire. Chaque contrôle de sécurité a son test ; un contrôle retiré fait échouer au moins l'un d'eux.
import { NextRequest } from 'next/server';
import * as oidc from 'openid-client';

jest.mock('openid-client', () => ({
  discovery: jest.fn(),
  allowInsecureRequests: jest.fn(),
  buildAuthorizationUrl: jest.fn(),
  buildEndSessionUrl: jest.fn(),
  authorizationCodeGrant: jest.fn(),
  refreshTokenGrant: jest.fn(),
  randomPKCECodeVerifier: jest.fn(() => 'VERIFIER-SECRET-1234567890'),
  randomState: jest.fn(),
  randomNonce: jest.fn(() => 'NONCE-SECRET-xyz'),
  calculatePKCECodeChallenge: jest.fn(async () => 'CHALLENGE-abc'),
}));

import { GET as login } from '@/app/[locale]/login/route';
import { GET as callback } from '@/app/auth/callback/route';
import { GET as reauth } from '@/app/auth/reauth/route';
import { GET as reauthDone } from '@/app/auth/reauth/done/route';
import * as configModule from '@/server/config';
import { resetOidcConfigurationForTests } from '@/server/auth/oidc';
import { LOGIN_COOKIE, SESSION_COOKIE } from '@/server/session/cookie';
import { getSessionStore } from '@/server/session/store';

const m = oidc as jest.Mocked<typeof oidc>;
const ORIGIN = 'http://localhost:3100';
const NOW = 1_800_000_000_000;
const sec = (ms: number) => Math.floor(ms / 1000);

let stateCounter = 0;
let claims: Record<string, unknown>;

function req(url: string, init: { cookie?: string; headers?: Record<string, string> } = {}) {
  const headers = new Headers(init.headers);
  if (init.cookie) headers.set('cookie', init.cookie);
  return new NextRequest(`${ORIGIN}${url}`, { method: 'GET', headers });
}

async function connected(subject = 'user-sub-1') {
  return getSessionStore().create({
    accessToken: 'AT-OLD',
    accessTokenExpiresAt: NOW,
    refreshToken: 'RT-OLD',
    idToken: 'IDT-OLD',
    subject,
    authTime: NOW - 3_600_000,
  });
}

/** Lance /auth/reauth avec la session `sid` ; rend la clé du cookie de connexion. */
async function startReauth(sid: string, ip = '10.0.0.1') {
  const res = await reauth(
    req('/auth/reauth', { cookie: `${SESSION_COOKIE}=${sid}`, headers: { 'x-real-ip': ip } }),
  );
  return { res, key: res.cookies.get(LOGIN_COOKIE)?.value };
}

function back(key: string | undefined, sid: string | undefined, query = '?code=c&state=s') {
  const cookie = [key && `${LOGIN_COOKIE}=${key}`, sid && `${SESSION_COOKIE}=${sid}`]
    .filter(Boolean)
    .join('; ');
  return callback(req(`/auth/callback${query}`, { cookie }));
}

const tokenResponse = (over: Record<string, unknown> = {}) => ({
  access_token: 'AT-NEW',
  refresh_token: 'RT-NEW',
  id_token: 'IDT-NEW',
  expires_in: 300,
  token_type: 'bearer',
  claims: () => claims,
  ...over,
});

beforeEach(() => {
  Object.assign(process.env, {
    BO_ENV: 'development',
    BO_PUBLIC_URL: ORIGIN,
    BO_API_BASE_URL: 'http://localhost:3000/v1',
    BO_OIDC_ISSUER: 'http://localhost:8180/realms/cashless',
    BO_OIDC_CLIENT_ID: 'cashless-back-office',
    BO_OIDC_CLIENT_SECRET: 'secret-demo-back-office-publique-2026',
    BO_SESSION_IDLE_MINUTES: '30',
  });
  delete process.env.BO_TRUSTED_PROXY_HOPS;
  configModule.resetBoConfigForTests();
  resetOidcConfigurationForTests();
  globalThis.__boSessions = new Map();
  globalThis.__boPendingLogins = new Map();
  jest.clearAllMocks();
  stateCounter = 0;
  claims = { sub: 'user-sub-1', auth_time: sec(Date.now()) };
  m.randomState.mockImplementation(() => `STATE-${(stateCounter += 1)}`);
  m.discovery.mockResolvedValue({ cfg: true } as never);
  m.buildAuthorizationUrl.mockImplementation(
    (_c, p) =>
      new URL(`http://localhost:8180/auth?${new URLSearchParams(p as Record<string, string>)}`),
  );
  m.authorizationCodeGrant.mockImplementation((async () => tokenResponse()) as never);
  for (const fn of ['info', 'warn', 'error', 'log'] as const) {
    jest.spyOn(console, fn).mockImplementation(() => undefined);
  }
});
afterEach(() => jest.restoreAllMocks());

describe('GET /auth/reauth', () => {
  it('sans cookie de session : 401, aucune redirection ni connexion en cours', async () => {
    const res = await reauth(req('/auth/reauth'));
    expect(res.status).toBe(401);
    expect(res.headers.get('location')).toBeNull();
    expect(globalThis.__boPendingLogins?.size).toBe(0);
  });

  it('cookie inconnu ou session de plus de 12 h : 401, aucune redirection', async () => {
    const unknown = await reauth(req('/auth/reauth', { cookie: `${SESSION_COOKIE}=inconnue` }));
    expect(unknown.status).toBe(401);
    const s = await connected();
    (globalThis.__boSessions?.get(s.id) as { createdAt: number }).createdAt -= 13 * 3_600_000;
    const old = await reauth(req('/auth/reauth', { cookie: `${SESSION_COOKIE}=${s.id}` }));
    expect(old.status).toBe(401);
    expect(old.headers.get('location')).toBeNull();
    expect(globalThis.__boPendingLogins?.size).toBe(0);
  });

  it('redirige avec prompt=login, max_age=300, PKCE S256, state et nonce', async () => {
    const s = await connected();
    const { res } = await startReauth(s.id);
    expect(res.status).toBe(302);
    const loc = new URL(res.headers.get('location') as string);
    expect(loc.searchParams.get('prompt')).toBe('login');
    expect(loc.searchParams.get('max_age')).toBe('300');
    expect(loc.searchParams.get('code_challenge_method')).toBe('S256');
    expect(loc.searchParams.get('state')).toBe('STATE-1');
    expect(loc.searchParams.get('nonce')).toBe('NONCE-SECRET-xyz');
    expect(loc.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/auth/callback`);
    expect(loc.searchParams.get('code_verifier')).toBeNull();
  });

  it('la connexion normale ne demande ni prompt ni max_age', async () => {
    const res = await login(req('/fr/login'), { params: Promise.resolve({ locale: 'fr' }) });
    const loc = new URL(res.headers.get('location') as string);
    expect(loc.searchParams.get('prompt')).toBeNull();
    expect(loc.searchParams.get('max_age')).toBeNull();
  });

  it("returnTo, purpose et locale de l'URL sont sans effet : retour fixe, purpose reauth", async () => {
    const s = await connected();
    const res = await reauth(
      req('/auth/reauth?returnTo=https://evil.example/x&purpose=login&locale=en', {
        cookie: `${SESSION_COOKIE}=${s.id}`,
      }),
    );
    expect(res.status).toBe(302);
    const row = globalThis.__boPendingLogins?.get('STATE-1');
    expect(row?.pending).toMatchObject({
      purpose: 'reauth',
      sessionId: s.id,
      returnTo: '/auth/reauth/done',
      locale: 'fr',
    });
  });

  it('21e connexion en cours de la même adresse : 429 + Retry-After 600, sans éviction', async () => {
    const s = await connected();
    for (let i = 0; i < 20; i++) expect((await startReauth(s.id)).res.status).toBe(302);
    const res = (await startReauth(s.id)).res;
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('600');
    expect(res.headers.get('location')).toBeNull();
    // Chaque tentative a pris le cookie précédent : on repart d'un cookie vierge pour vérifier la limite.
    expect((await startReauth(s.id, '10.0.0.2')).res.status).toBe(302);
  });
});

describe('retour de Keycloak, réauthentification', () => {
  it('réussite : jetons et auth_time remplacés, createdAt inchangé, retour fixe, aucun jeton exposé', async () => {
    const s = await connected();
    const before = (await getSessionStore().get(s.id)) as { createdAt: number };
    const { key } = await startReauth(s.id);
    claims = { sub: 'user-sub-1', auth_time: sec(Date.now()) - 10 };
    const res = await back(key, s.id);
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe(`${ORIGIN}/auth/reauth/done`);
    const after = await getSessionStore().get(s.id);
    expect(after).toMatchObject({
      accessToken: 'AT-NEW',
      refreshToken: 'RT-NEW',
      idToken: 'IDT-NEW',
      subject: 'user-sub-1',
    });
    expect(after?.createdAt).toBe(before.createdAt);
    expect(after?.authTime).toBe(claims.auth_time ? (claims.auth_time as number) * 1000 : -1);
    const everything = `${[...res.headers.entries()].join('\n')}${await res.clone().text()}`;
    for (const secret of ['AT-NEW', 'RT-NEW', 'IDT-NEW', 'AT-OLD', 'VERIFIER-SECRET']) {
      expect(everything).not.toContain(secret);
    }
  });

  it.each([
    ['absent', undefined],
    ['non numérique', '1700000000'],
    ['ancien (301 s)', sec(Date.now()) - 301],
    ['futur (+120 s)', sec(Date.now()) + 120],
  ])('auth_time %s : refus, session inchangée', async (_label, authTime) => {
    const s = await connected();
    const { key } = await startReauth(s.id);
    claims = { sub: 'user-sub-1', ...(authTime === undefined ? {} : { auth_time: authTime }) };
    const res = await back(key, s.id);
    expect(res.status).toBe(400);
    expect(res.headers.get('location')).toBeNull();
    const after = await getSessionStore().get(s.id);
    expect(after).toMatchObject({ accessToken: 'AT-OLD', refreshToken: 'RT-OLD' });
    expect(after?.authTime).toBe(s.authTime);
  });

  it("auth_time absent n'est jamais remplacé par « maintenant » en réauthentification (mais l'est à la connexion)", async () => {
    claims = { sub: 'user-sub-1' };
    const resLogin = await login(req('/fr/login'), { params: Promise.resolve({ locale: 'fr' }) });
    const loginKey = resLogin.cookies.get(LOGIN_COOKIE)?.value;
    const t0 = Date.now();
    const ok = await back(loginKey, undefined);
    expect(ok.status).toBe(302);
    const sid = ok.cookies.get(SESSION_COOKIE)?.value as string;
    expect((await getSessionStore().get(sid))?.authTime).toBeGreaterThanOrEqual(t0);
    const { key } = await startReauth(sid);
    expect((await back(key, sid)).status).toBe(400);
  });

  it('autre sub : session supprimée, cookie effacé, page « session fermée »', async () => {
    const s = await connected();
    const { key } = await startReauth(s.id);
    claims = { sub: 'autre-compte', auth_time: sec(Date.now()) };
    const res = await back(key, s.id);
    expect(res.status).toBe(403);
    expect(await res.text()).toContain('Session fermée');
    expect(globalThis.__boSessions?.has(s.id)).toBe(false);
    const cleared = res.headers.getSetCookie().find((c) => c.startsWith(`${SESSION_COOKIE}=;`));
    expect(cleared).toMatch(/Max-Age=0/i);
  });

  it('state rejoué : second passage refusé, session non modifiée une 2e fois', async () => {
    const s = await connected();
    const { key } = await startReauth(s.id);
    expect((await back(key, s.id)).status).toBe(302);
    const after = await getSessionStore().get(s.id);
    m.authorizationCodeGrant.mockClear();
    const again = await back(key, s.id);
    // Session déjà valide : le second retour mène à l'accueil (303) au lieu de la page d'échec ; il reste refusé :
    // aucun échange, session non modifiée une 2e fois (ADR-320, complément du 7 décembre 2026).
    expect(again.status).toBe(303);
    expect(again.headers.get('location')).toMatch(/\/fr$/);
    expect(again.cookies.get(SESSION_COOKIE)).toBeUndefined();
    expect(m.authorizationCodeGrant).not.toHaveBeenCalled();
    // La lecture du magasin avance `lastSeenAt` ; jetons et `authTime` restent ceux du premier passage.
    expect(await getSessionStore().get(s.id)).toMatchObject({
      accessToken: after?.accessToken,
      authTime: after?.authTime,
    });
  });

  it('échange refusé en réauthentification, session valide : reste 400, session inchangée', async () => {
    const s = await connected();
    const { key } = await startReauth(s.id);
    m.authorizationCodeGrant.mockRejectedValueOnce(
      Object.assign(new Error('state'), { code: 'X' }),
    );
    const res = await back(key, s.id);
    expect(res.status).toBe(400);
    expect((await getSessionStore().get(s.id))?.accessToken).toBe('AT-OLD');
  });

  it("cookie de session absent ou d'une autre session : refus, aucune session modifiée", async () => {
    const s = await connected();
    const other = await connected('autre');
    for (const sid of [undefined, other.id]) {
      const { key } = await startReauth(s.id, `10.1.0.${sid ? 2 : 1}`);
      const res = await back(key, sid);
      expect(res.status).toBe(400);
    }
    expect((await getSessionStore().get(s.id))?.accessToken).toBe('AT-OLD');
    expect((await getSessionStore().get(other.id))?.accessToken).toBe('AT-OLD');
  });

  it('session morte entre-temps : refus', async () => {
    const s = await connected();
    const { key } = await startReauth(s.id);
    await getSessionStore().delete(s.id);
    expect((await back(key, s.id)).status).toBe(400);
  });

  it('?purpose=reauth forgé sur /auth/callback : le purpose vient de la base (connexion normale)', async () => {
    const s = await connected();
    const resLogin = await login(req('/fr/login'), { params: Promise.resolve({ locale: 'fr' }) });
    const key = resLogin.cookies.get(LOGIN_COOKIE)?.value;
    const res = await back(key, s.id, '?code=c&state=s&purpose=reauth&sessionId=' + s.id);
    expect(res.status).toBe(302);
    // Connexion normale : l'ancienne session du navigateur est supprimée et une nouvelle est créée.
    expect(globalThis.__boSessions?.has(s.id)).toBe(false);
    expect(res.cookies.get(SESSION_COOKIE)?.value).not.toBe(s.id);
  });
});

describe('connexion normale : auth_time et plafond', () => {
  const ctx = { params: Promise.resolve({ locale: 'fr' }) };

  it('authTime de la session = auth_time du jeton (en ms)', async () => {
    const at = sec(Date.now()) - 120;
    claims = { sub: 'user-sub-1', auth_time: at };
    const key = (await login(req('/fr/login'), ctx)).cookies.get(LOGIN_COOKIE)?.value;
    const res = await back(key, undefined);
    const sid = res.cookies.get(SESSION_COOKIE)?.value as string;
    expect((await getSessionStore().get(sid))?.authTime).toBe(at * 1000);
  });

  it("21e /login d'une adresse : 429 + Retry-After 600, aucune redirection, les 20 premières intactes", async () => {
    const hdr = { 'x-real-ip': '10.9.9.9' };
    for (let i = 0; i < 20; i++) {
      expect((await login(req('/fr/login', { headers: hdr }), ctx)).status).toBe(302);
    }
    const res = await login(req('/fr/login', { headers: hdr }), ctx);
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('600');
    expect(res.headers.get('location')).toBeNull();
    expect(globalThis.__boPendingLogins?.size).toBe(20);
    expect(
      (await login(req('/fr/login', { headers: { 'x-real-ip': '10.9.9.8' } }), ctx)).status,
    ).toBe(302);
  });

  it('BO_TRUSTED_PROXY_HOPS=0 : X-Forwarded-For forgé ne contourne pas le plafond', async () => {
    for (let i = 0; i < 20; i++) {
      const h = { 'x-real-ip': '10.9.9.9', 'x-forwarded-for': `9.9.9.${i}` };
      expect((await login(req('/fr/login', { headers: h }), ctx)).status).toBe(302);
    }
    const h = { 'x-real-ip': '10.9.9.9', 'x-forwarded-for': '9.9.9.200' };
    expect((await login(req('/fr/login', { headers: h }), ctx)).status).toBe(429);
  });

  it("BO_TRUSTED_PROXY_HOPS=1 : l'adresse est le dernier élément de X-Forwarded-For", async () => {
    process.env.BO_TRUSTED_PROXY_HOPS = '1';
    configModule.resetBoConfigForTests();
    for (let i = 0; i < 20; i++) {
      const h = { 'x-forwarded-for': `6.6.6.${i}, 7.7.7.7` };
      expect((await login(req('/fr/login', { headers: h }), ctx)).status).toBe(302);
    }
    expect(
      (await login(req('/fr/login', { headers: { 'x-forwarded-for': '1.1.1.1, 7.7.7.7' } }), ctx))
        .status,
    ).toBe(429);
    expect(
      (await login(req('/fr/login', { headers: { 'x-forwarded-for': '1.1.1.1, 7.7.7.8' } }), ctx))
        .status,
    ).toBe(302);
  });
});

describe('GET /auth/reauth/done', () => {
  const NONCE = 'AbCdEfGhIjKlMnOpQrStUv==';
  const SCRIPT_BODY =
    "window.opener?.postMessage({ type: 'bo-reauth-done' }, location.origin); window.close();";

  it('script avec le nonce de x-nonce ; postMessage vers location.origin, jamais *', async () => {
    const res = reauthDone(req('/auth/reauth/done', { headers: { 'x-nonce': NONCE } }));
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain(`<script nonce="${NONCE}">${SCRIPT_BODY}</script>`);
    expect(html).not.toContain("'*'");
    expect(html).not.toMatch(/token|sub|session|secret/i);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('aucun attribut style ni balise style (la CSP ne les admet pas sans nonce)', async () => {
    const html = await reauthDone(
      req('/auth/reauth/done', { headers: { 'x-nonce': NONCE } }),
    ).text();
    expect(html).not.toMatch(/style=|<style/i);
  });

  it("nonce de forme douteuse : aucun script (pas d'injection)", async () => {
    const res = reauthDone(req('/auth/reauth/done', { headers: { 'x-nonce': '"><script>x' } }));
    expect(await res.text()).not.toContain('<script');
  });

  it('sans x-nonce hors production : script sans nonce ; en production : aucun script', async () => {
    const dev = await reauthDone(req('/auth/reauth/done')).text();
    expect(dev).toContain(`<script>${SCRIPT_BODY}</script>`);
    Object.assign(process.env, {
      BO_ENV: 'production',
      BO_PUBLIC_URL: 'https://bo.cashless.example',
      BO_API_BASE_URL: 'https://api.cashless.example/v1',
      BO_OIDC_ISSUER: 'https://id.cashless.example/realms/cashless',
      BO_OIDC_CLIENT_SECRET: 'x'.repeat(40),
      BO_SESSION_STORE: 'pg',
      BO_SESSION_DATABASE_URL: 'postgres://cashless_bo_app:x@127.0.0.1:5433/cashless_bo',
      BO_SESSION_KEYS: `k1:${Buffer.alloc(32, 3).toString('base64')}`,
      BO_TRUSTED_PROXY_HOPS: '1',
    });
    configModule.resetBoConfigForTests();
    const prod = await reauthDone(req('/auth/reauth/done')).text();
    process.env.BO_SESSION_STORE = 'memory';
    configModule.resetBoConfigForTests();
    expect(prod).not.toContain('<script');
  });
});
