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
  randomState: jest.fn(() => 'STATE-SECRET-abc'),
  randomNonce: jest.fn(() => 'NONCE-SECRET-xyz'),
  calculatePKCECodeChallenge: jest.fn(async () => 'CHALLENGE-abc'),
}));

import { GET as login } from '@/app/[locale]/login/route';
import { GET as callback } from '@/app/auth/callback/route';
import { GET as logoutGet, POST as logout } from '@/app/auth/logout/route';
import { getAccessToken } from '@/server/auth/access-token';
import { resetBoConfigForTests } from '@/server/config';
import { resetOidcConfigurationForTests } from '@/server/auth/oidc';
import { LOGIN_COOKIE, SESSION_COOKIE } from '@/server/session/cookie';
import { getSessionStore } from '@/server/session/store';

const m = oidc as jest.Mocked<typeof oidc>;
const ORIGIN = 'http://localhost:3100';
const SECRETS = [
  'AT-SECRET-1',
  'RT-SECRET-1',
  'IDT-SECRET-1',
  'CODE-SECRET-9',
  'AT-SECRET-2',
  'RT-SECRET-2',
];

const tokenResponse = (over: Record<string, unknown> = {}) => ({
  access_token: 'AT-SECRET-1',
  refresh_token: 'RT-SECRET-1',
  id_token: 'IDT-SECRET-1',
  expires_in: 300,
  token_type: 'bearer',
  claims: () => ({ sub: 'user-sub-1' }),
  ...over,
});

function req(
  url: string,
  init: {
    method?: string;
    cookie?: string;
    headers?: Record<string, string>;
    body?: BodyInit;
  } = {},
) {
  const headers = new Headers(init.headers);
  if (init.cookie) headers.set('cookie', init.cookie);
  return new NextRequest(`${ORIGIN}${url}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body,
  });
}

const loginCtx = (locale: string) => ({ params: Promise.resolve({ locale }) });

async function whole(res: Response): Promise<string> {
  let out = '';
  res.headers.forEach((v, k) => (k === 'set-cookie' ? undefined : (out += `${k}: ${v}\n`)));
  return out + (await res.clone().text());
}

async function startLogin(returnTo?: string, locale = 'fr') {
  const q = returnTo === undefined ? '' : `?returnTo=${encodeURIComponent(returnTo)}`;
  const res = await login(req(`/${locale}/login${q}`), loginCtx(locale));
  const key = res.cookies.get(LOGIN_COOKIE)?.value;
  return { res, key };
}

let logs: string[];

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
  resetBoConfigForTests();
  resetOidcConfigurationForTests();
  globalThis.__boSessions = new Map();
  globalThis.__boPendingLogins = new Map();
  jest.clearAllMocks();
  m.discovery.mockResolvedValue({ cfg: true } as never);
  m.buildAuthorizationUrl.mockImplementation(
    (_c, p) =>
      new URL(`http://localhost:8180/auth?${new URLSearchParams(p as Record<string, string>)}`),
  );
  m.buildEndSessionUrl.mockImplementation(
    (_c, p) =>
      new URL(`http://localhost:8180/logout?${new URLSearchParams(p as Record<string, string>)}`),
  );
  m.authorizationCodeGrant.mockResolvedValue(tokenResponse() as never);
  logs = [];
  for (const fn of ['info', 'warn', 'error', 'log'] as const) {
    jest.spyOn(console, fn).mockImplementation((...a: unknown[]) => void logs.push(a.join(' ')));
  }
});
afterEach(() => jest.restoreAllMocks());

describe('connexion', () => {
  it('redirige vers Keycloak avec PKCE S256, state, nonce ; cookie de connexion HttpOnly', async () => {
    const { res, key } = await startLogin('/fr/events');
    expect(res.status).toBe(302);
    const loc = new URL(res.headers.get('location') as string);
    expect(loc.searchParams.get('code_challenge_method')).toBe('S256');
    expect(loc.searchParams.get('code_challenge')).toBe('CHALLENGE-abc');
    expect(loc.searchParams.get('state')).toBe('STATE-SECRET-abc');
    expect(loc.searchParams.get('nonce')).toBe('NONCE-SECRET-xyz');
    expect(loc.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/auth/callback`);
    expect(loc.searchParams.get('scope')).toBe('openid profile email');
    expect(loc.searchParams.get('ui_locales')).toBe('fr');
    expect(loc.searchParams.get('code_verifier')).toBeNull();
    const setCookie = res.headers.get('set-cookie') as string;
    expect(setCookie).toContain(`${LOGIN_COOKIE}=`);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toMatch(/Max-Age=600/i);
    expect(setCookie).toMatch(/Path=\//i);
    expect(setCookie).not.toMatch(/Domain/i);
    // Le cookie lie le navigateur au `state` (déjà visible dans l'URL d'autorisation) ; ni vérificateur ni nonce.
    expect(key).toBe('STATE-SECRET-abc');
    for (const secret of ['VERIFIER-SECRET', 'NONCE-SECRET']) {
      expect(setCookie).not.toContain(secret);
    }
  });

  it('langue inconnue : 404', async () => {
    const res = await login(req('/de/login'), loginCtx('de'));
    expect(res.status).toBe(404);
  });

  it("le redirect_uri vient de publicUrl, pas de l'en-tête Host ni X-Forwarded-*", async () => {
    const res = await login(
      req('/fr/login', {
        headers: {
          host: 'evil.example',
          'x-forwarded-host': 'evil.example',
          'x-forwarded-proto': 'https',
        },
      }),
      loginCtx('fr'),
    );
    const loc = new URL(res.headers.get('location') as string);
    expect(loc.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/auth/callback`);
  });

  it('Keycloak injoignable : page 503 FR et EN, lien réessayer, aucune redirection', async () => {
    m.discovery.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    const res = await login(req('/fr/login?returnTo=%2Ffr%2Fevents'), loginCtx('fr'));
    expect(res.status).toBe(503);
    expect(res.headers.get('location')).toBeNull();
    const html = await res.text();
    expect(html).toContain('injoignable');
    expect(html).toContain('unreachable');
    expect(html).toContain('href="/fr/login?returnTo=%2Ffr%2Fevents"');
    // La découverte échouée n'est pas mémorisée : un nouvel essai refait la demande.
    const again = await login(req('/fr/login'), loginCtx('fr'));
    expect(again.status).toBe(302);
  });
});

describe('retour de Keycloak', () => {
  async function loginThenCallback(
    returnTo = '/fr/events',
    query = '?code=CODE-SECRET-9&state=STATE-SECRET-abc',
  ) {
    const { key } = await startLogin(returnTo);
    return {
      key,
      res: await callback(req(`/auth/callback${query}`, { cookie: `${LOGIN_COOKIE}=${key}` })),
    };
  }

  it('réussite : session, cookie __Host-bo_sid HttpOnly Secure Lax Path=/, aucun jeton dans la réponse', async () => {
    const { res } = await loginThenCallback();
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe(`${ORIGIN}/fr/events`);
    const sid = res.cookies.get(SESSION_COOKIE)?.value as string;
    expect((await getSessionStore().get(sid))?.subject).toBe('user-sub-1');
    const cookies = res.headers.getSetCookie();
    const sidCookie = cookies.find((c) => c.startsWith(`${SESSION_COOKIE}=`)) as string;
    expect(sidCookie).toMatch(/HttpOnly/i);
    expect(sidCookie).toMatch(/Secure/i);
    expect(sidCookie).toMatch(/SameSite=Lax/i);
    expect(sidCookie).toMatch(/Path=\//i);
    expect(sidCookie).not.toMatch(/Domain/i);
    expect(cookies.find((c) => c.startsWith(`${LOGIN_COOKIE}=;`))).toMatch(/Max-Age=0/i);
    const everything = (await whole(res)) + cookies.join('\n');
    for (const s of [...SECRETS, 'STATE-SECRET', 'NONCE-SECRET', 'VERIFIER-SECRET']) {
      expect(everything).not.toContain(s);
    }
    expect(logs.join('\n')).toContain('user-sub-1');
    for (const s of [...SECRETS, 'STATE-SECRET', 'NONCE-SECRET', 'VERIFIER-SECRET']) {
      expect(logs.join('\n')).not.toContain(s);
    }
  });

  it('transmet à la bibliothèque state, nonce et vérificateur attendus, et une URL issue de publicUrl', async () => {
    await loginThenCallback();
    const [, url, checks] = m.authorizationCodeGrant.mock.calls[0] as [
      unknown,
      URL,
      Record<string, unknown>,
    ];
    expect(url.origin).toBe(ORIGIN);
    expect(url.pathname).toBe('/auth/callback');
    expect(checks).toMatchObject({
      pkceCodeVerifier: 'VERIFIER-SECRET-1234567890',
      expectedState: 'STATE-SECRET-abc',
      expectedNonce: 'NONCE-SECRET-xyz',
      idTokenExpected: true,
    });
  });

  it("l'URL transmise à la bibliothèque ignore l'hôte de la requête reçue", async () => {
    const { key } = await startLogin();
    const hostile = new NextRequest('https://evil.example/auth/callback?code=c&state=s', {
      headers: { cookie: `${LOGIN_COOKIE}=${key}`, 'x-forwarded-host': 'evil.example' },
    });
    await callback(hostile);
    const url = m.authorizationCodeGrant.mock.calls[0]?.[1] as URL;
    expect(url.origin).toBe(ORIGIN);
    expect(url.search).toBe('?code=c&state=s');
  });

  it('state faux (la bibliothèque lève) : 400, aucune session', async () => {
    m.authorizationCodeGrant.mockRejectedValueOnce(
      Object.assign(new Error('state mismatch CODE-SECRET-9'), {
        code: 'OAUTH_INVALID_RESPONSE_PARAMETER',
      }),
    );
    const { res } = await loginThenCallback();
    expect(res.status).toBe(400);
    expect(res.cookies.get(SESSION_COOKIE)).toBeUndefined();
    expect(globalThis.__boSessions?.size).toBe(0);
    expect(logs.join('\n')).not.toContain('CODE-SECRET-9');
    expect(await res.text()).not.toContain('CODE-SECRET-9');
  });

  it('connexion en cours rejouée : 400 au second passage', async () => {
    const { key } = await startLogin();
    const first = await callback(
      req('/auth/callback?code=c&state=s', { cookie: `${LOGIN_COOKIE}=${key}` }),
    );
    expect(first.status).toBe(302);
    const second = await callback(
      req('/auth/callback?code=c&state=s', { cookie: `${LOGIN_COOKIE}=${key}` }),
    );
    expect(second.status).toBe(400);
    expect(globalThis.__boSessions?.size).toBe(1);
  });

  it('second retour de Keycloak avec la session déjà ouverte : page visée, aucun échange ni session de plus', async () => {
    const { key } = await startLogin('/fr/events');
    const first = await callback(
      req('/auth/callback?code=c&state=s', { cookie: `${LOGIN_COOKIE}=${key}` }),
    );
    const sid = first.cookies.get(SESSION_COOKIE)!.value;
    m.authorizationCodeGrant.mockClear();
    const second = await callback(
      req('/auth/callback?code=c2&state=s', {
        cookie: `${LOGIN_COOKIE}=${key}; ${SESSION_COOKIE}=${sid}`,
      }),
    );
    expect(second.status).toBe(303);
    expect(second.headers.get('location')).toBe(`${ORIGIN}/fr`);
    expect(second.cookies.get(SESSION_COOKIE)).toBeUndefined();
    expect(m.authorizationCodeGrant).not.toHaveBeenCalled();
    expect(globalThis.__boSessions?.size).toBe(1);
    expect(logs.join('\n')).toContain('no_pending_login:already_signed_in');
    expect(second.headers.get('cache-control')).toBe('no-store');
    expect(second.cookies.get(LOGIN_COOKIE)?.value).toBe('');
  });

  it('échange refusé avec une session valide : page visée de la connexion, aucune session de plus', async () => {
    const existing = await getSessionStore().create({
      accessToken: 'x',
      accessTokenExpiresAt: Date.now() + 60_000,
      subject: 'user-sub-1',
      authTime: Date.now(),
    });
    const { key } = await startLogin('/fr/events');
    m.authorizationCodeGrant.mockRejectedValueOnce(
      Object.assign(new Error('state'), { code: 'X' }),
    );
    const res = await callback(
      req('/auth/callback?code=c&state=autre', {
        cookie: `${LOGIN_COOKIE}=${key}; ${SESSION_COOKIE}=${existing.id}`,
      }),
    );
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe(`${ORIGIN}/fr/events`);
    expect(globalThis.__boSessions?.size).toBe(1);
  });

  it('session inconnue ou expirée : la page d’échec reste la règle', async () => {
    const res = await callback(
      req('/auth/callback?code=c&state=s', { cookie: `${SESSION_COOKIE}=inconnue` }),
    );
    expect(res.status).toBe(400);
    expect(await res.text()).toContain('href="/fr/login"');
  });

  it('cookie absent ou inconnu : 400 avec lien vers /fr/login', async () => {
    for (const cookie of [undefined, `${LOGIN_COOKIE}=inconnu`]) {
      const res = await callback(req('/auth/callback?code=c&state=s', { cookie }));
      expect(res.status).toBe(400);
      expect(await res.text()).toContain('href="/fr/login"');
    }
    expect(m.authorizationCodeGrant).not.toHaveBeenCalled();
  });

  it('paramètre error de Keycloak : 400 lisible, sans détail, aucun échange', async () => {
    const { res } = await loginThenCallback(
      '/fr',
      '?error=access_denied&error_description=SECRET-DETAIL',
    );
    expect(res.status).toBe(400);
    expect(await res.text()).not.toContain('SECRET-DETAIL');
    expect(m.authorizationCodeGrant).not.toHaveBeenCalled();
  });

  it('langue choisie sur la page de connexion (claim locale) : le retour suit cette langue', async () => {
    m.authorizationCodeGrant.mockResolvedValueOnce(
      tokenResponse({ claims: () => ({ sub: 'user-sub-1', locale: 'pt' }) }) as never,
    );
    const { res } = await loginThenCallback('/fr/events');
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe(`${ORIGIN}/pt/events`);
  });

  it('claim locale hors liste : le retour garde la langue de départ', async () => {
    m.authorizationCodeGrant.mockResolvedValueOnce(
      tokenResponse({ claims: () => ({ sub: 'user-sub-1', locale: 'de' }) }) as never,
    );
    const { res } = await loginThenCallback('/fr/events');
    expect(res.headers.get('location')).toBe(`${ORIGIN}/fr/events`);
  });

  it('returnTo hostile : redirection vers /fr', async () => {
    for (const hostile of ['//evil.com', 'https://evil.com/x', '/\\evil.com']) {
      const { res } = await loginThenCallback(hostile);
      expect(res.headers.get('location')).toBe(`${ORIGIN}/fr`);
    }
  });

  it('une session préexistante du navigateur est supprimée (pas de fixation)', async () => {
    const old = await getSessionStore().create({
      accessToken: 'x',
      accessTokenExpiresAt: 0,
      subject: 'old',
      authTime: 0,
    });
    const { key } = await startLogin();
    const res = await callback(
      req('/auth/callback?code=c&state=s', {
        cookie: `${LOGIN_COOKIE}=${key}; ${SESSION_COOKIE}=${old.id}`,
      }),
    );
    expect(res.cookies.get(SESSION_COOKIE)?.value).not.toBe(old.id);
    expect(globalThis.__boSessions?.has(old.id)).toBe(false);
  });

  it('id_token sans sub : 400, aucune session', async () => {
    m.authorizationCodeGrant.mockResolvedValueOnce(
      tokenResponse({ claims: () => undefined }) as never,
    );
    const { res } = await loginThenCallback();
    expect(res.status).toBe(400);
    expect(globalThis.__boSessions?.size).toBe(0);
  });
});

describe('déconnexion', () => {
  async function connected() {
    const { key } = await startLogin();
    const res = await callback(
      req('/auth/callback?code=c&state=s', { cookie: `${LOGIN_COOKIE}=${key}` }),
    );
    return res.cookies.get(SESSION_COOKIE)?.value as string;
  }
  const post = (
    cookie: string | undefined,
    headers: Record<string, string> = { origin: ORIGIN },
    body = 'locale=fr',
  ) =>
    logout(
      req('/auth/logout', {
        method: 'POST',
        cookie,
        headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers },
        body,
      }),
    );

  it('sans Origin : 403 et la session reste', async () => {
    const sid = await connected();
    const res = await post(`${SESSION_COOKIE}=${sid}`, {});
    expect(res.status).toBe(403);
    expect(globalThis.__boSessions?.has(sid)).toBe(true);
  });

  it('Origin étrangère : 403', async () => {
    const sid = await connected();
    const res = await post(`${SESSION_COOKIE}=${sid}`, { origin: 'https://evil.example' });
    expect(res.status).toBe(403);
    expect(globalThis.__boSessions?.has(sid)).toBe(true);
  });

  it('GET : 405', () => {
    expect(logoutGet().status).toBe(405);
  });

  // Page de relais (et non 303) : une redirection hors origine depuis le formulaire est bloquée par la CSP
  // `form-action 'self'` ; correctif du 06/12/2026, décision du porteur (aucun id_token_hint, ADR-312).
  const relayTarget = async (res: Response) => {
    const html = await res.clone().text();
    const meta = /<meta http-equiv="refresh" content="0;url=([^"]+)">/.exec(html);
    expect(meta).not.toBeNull();
    return new URL((meta?.[1] ?? '').replace(/&amp;/g, '&'));
  };

  it('POST : cookie effacé, session absente, page de relais vers la fin de session (client_id, sans jeton)', async () => {
    const sid = await connected();
    const res = await post(`${SESSION_COOKIE}=${sid}`, { origin: ORIGIN }, 'locale=en');
    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
    const target = await relayTarget(res);
    expect(target.origin).toBe('http://localhost:8180');
    expect(target.searchParams.get('client_id')).toBe('cashless-back-office');
    expect(target.searchParams.get('post_logout_redirect_uri')).toBe(`${ORIGIN}/en/login`);
    expect(target.searchParams.has('id_token_hint')).toBe(false);
    expect(globalThis.__boSessions?.has(sid)).toBe(false);
    const cleared = res.headers
      .getSetCookie()
      .find((c) => c.startsWith(`${SESSION_COOKIE}=;`)) as string;
    expect(cleared).toMatch(/Max-Age=0/i);
    expect(cleared).toMatch(/HttpOnly/i);
    expect(cleared).toMatch(/Secure/i);
  });

  it('déconnexion : aucun jeton dans les en-têtes, le corps ni les cookies (OP-N232, ADR-312)', async () => {
    const sid = await connected();
    const res = await post(`${SESSION_COOKIE}=${sid}`, { origin: ORIGIN }, 'locale=en');
    let all = '';
    res.headers.forEach((v, k) => (all += `${k}: ${v}\n`));
    all += (await res.clone().text()) + res.headers.getSetCookie().join('\n');
    for (const s of ['AT-SECRET-1', 'RT-SECRET-1', 'IDT-SECRET-1']) {
      expect(all).not.toContain(s);
    }
    expect(m.buildEndSessionUrl).toHaveBeenCalledWith(
      expect.anything(),
      expect.not.objectContaining({ id_token_hint: expect.anything() }),
    );
  });

  it('page de relais : aucun attribut style ni script (CSP)', async () => {
    const sid = await connected();
    const html = await (await post(`${SESSION_COOKIE}=${sid}`)).text();
    expect(html).not.toMatch(/style=|<script/i);
  });

  it('langue invalide : /fr/login', async () => {
    const sid = await connected();
    const res = await post(`${SESSION_COOKIE}=${sid}`, { origin: ORIGIN }, 'locale=//evil.com');
    expect((await relayTarget(res)).searchParams.get('post_logout_redirect_uri')).toBe(
      `${ORIGIN}/fr/login`,
    );
  });

  it('sans session : redirection vers /fr/login', async () => {
    const res = await post(undefined);
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe(`${ORIGIN}/fr/login`);
  });

  it('Keycloak injoignable : session locale quand même supprimée, redirection vers /fr/login', async () => {
    const sid = await connected();
    resetOidcConfigurationForTests();
    m.discovery.mockRejectedValueOnce(new Error('down'));
    const res = await post(`${SESSION_COOKIE}=${sid}`);
    expect(res.headers.get('location')).toBe(`${ORIGIN}/fr/login`);
    expect(globalThis.__boSessions?.has(sid)).toBe(false);
  });
});

describe("jeton d'accès", () => {
  const make = (expiresInMs: number) =>
    getSessionStore().create({
      accessToken: 'AT-SECRET-1',
      accessTokenExpiresAt: Date.now() + expiresInMs,
      refreshToken: 'RT-SECRET-1',
      subject: 's',
      authTime: 0,
    });

  it('jeton valide : rendu sans rafraîchir ; sans session : NO_SESSION', async () => {
    const s = await make(120_000);
    expect(await getAccessToken(s.id)).toEqual({ ok: true, token: 'AT-SECRET-1', sessionId: s.id });
    expect(m.refreshTokenGrant).not.toHaveBeenCalled();
    expect(await getAccessToken(undefined)).toEqual({ ok: false, reason: 'NO_SESSION' });
    expect(await getAccessToken('inconnue')).toEqual({ ok: false, reason: 'NO_SESSION' });
  });

  it('deux appels simultanés : un seul refreshTokenGrant', async () => {
    const s = await make(10_000);
    m.refreshTokenGrant.mockResolvedValue(
      tokenResponse({ access_token: 'AT-SECRET-2', refresh_token: 'RT-SECRET-2' }) as never,
    );
    const [a, b] = await Promise.all([getAccessToken(s.id), getAccessToken(s.id)]);
    expect(m.refreshTokenGrant).toHaveBeenCalledTimes(1);
    expect(a).toEqual({ ok: true, token: 'AT-SECRET-2', sessionId: s.id });
    expect(b).toEqual(a);
    expect((await getSessionStore().get(s.id))?.refreshToken).toBe('RT-SECRET-2');
  });

  it('refus du jeton de rafraîchissement : EXPIRED et session supprimée', async () => {
    const s = await make(10_000);
    m.refreshTokenGrant.mockRejectedValueOnce(
      Object.assign(new Error('invalid_grant'), { code: 'OAUTH_RESPONSE_BODY_ERROR' }),
    );
    expect(await getAccessToken(s.id)).toEqual({ ok: false, reason: 'EXPIRED' });
    expect(globalThis.__boSessions?.has(s.id)).toBe(false);
    expect(logs.join('\n')).not.toContain('RT-SECRET-1');
  });

  it('Keycloak injoignable, jeton encore valide : on garde le jeton actuel', async () => {
    const s = await make(10_000);
    m.refreshTokenGrant.mockRejectedValueOnce(new TypeError('fetch failed'));
    expect(await getAccessToken(s.id)).toEqual({ ok: true, token: 'AT-SECRET-1', sessionId: s.id });
    expect(globalThis.__boSessions?.has(s.id)).toBe(true);
  });

  it('Keycloak injoignable, jeton expiré : EXPIRED', async () => {
    const s = await make(-1_000);
    m.refreshTokenGrant.mockRejectedValueOnce(new TypeError('fetch failed'));
    expect(await getAccessToken(s.id)).toEqual({ ok: false, reason: 'EXPIRED' });
    expect(globalThis.__boSessions?.has(s.id)).toBe(false);
  });

  it('sans jeton de rafraîchissement et jeton proche de la fin : EXPIRED', async () => {
    const s = await getSessionStore().create({
      accessToken: 'a',
      accessTokenExpiresAt: Date.now() + 1_000,
      subject: 's',
      authTime: 0,
    });
    expect(await getAccessToken(s.id)).toEqual({ ok: false, reason: 'EXPIRED' });
  });
});
