import { NextRequest } from 'next/server';

jest.mock('@/server/auth/access-token', () => ({ getAccessToken: jest.fn() }));

import { GET, POST } from '@/app/api/bff/[operation]/route';
import { getAccessToken } from '@/server/auth/access-token';
import { resetBoConfigForTests } from '@/server/config';
import { SESSION_COOKIE } from '@/server/session/cookie';
import { getSessionStore } from '@/server/session/store';

const ORIGIN = 'http://localhost:3100';
const API = 'http://api.example.internal/v1';
const TOKEN = 'ACCESS-TOKEN-SECRET-xyz';
const OP = '11111111-1111-4111-8111-111111111111';
const EV = '22222222-2222-4222-8222-222222222222';
const PHONE = '+221771234567';

const mockToken = getAccessToken as jest.Mock;
const fetchMock = jest.fn();
const realFetch = global.fetch;
const savedEnv = { ...process.env };

let liveSessionId = 'sid-1';
function ok(token = TOKEN, sessionId = liveSessionId) {
  mockToken.mockResolvedValue({ ok: true, token, sessionId });
}

function req(
  op: string,
  init: { method?: string; qs?: string; headers?: Record<string, string>; body?: string } = {},
) {
  const headers = new Headers(init.headers);
  headers.set('cookie', `${SESSION_COOKIE}=sid-1`);
  return new NextRequest(`${ORIGIN}/api/bff/${op}${init.qs ?? ''}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body,
  });
}
const ctx = (operation: string) => ({ params: Promise.resolve({ operation }) });
const get = (op: string, qs = '', headers: Record<string, string> = {}) =>
  GET(req(op, { qs, headers }), ctx(op));
const postHeaders = {
  'x-requested-with': 'bo',
  origin: ORIGIN,
  'content-type': 'application/json',
};
const post = (op: string, body: string, headers: Record<string, string> = postHeaders, qs = '') =>
  POST(req(op, { method: 'POST', body, headers, qs }), ctx(op));

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

let logs: string[];
beforeEach(async () => {
  Object.assign(process.env, {
    BO_ENV: 'test',
    BO_PUBLIC_URL: ORIGIN,
    BO_API_BASE_URL: API,
    BO_OIDC_ISSUER: 'http://localhost:8180/realms/cashless',
    BO_OIDC_CLIENT_ID: 'back-office',
    BO_OIDC_CLIENT_SECRET: 'test-secret',
  });
  resetBoConfigForTests();
  // Session vivante, authentifiée à l'instant : les écritures passent la garde de réauthentification.
  liveSessionId = (
    await getSessionStore().create({
      accessToken: TOKEN,
      accessTokenExpiresAt: Date.now() + 600_000,
      subject: 'sub-1',
      authTime: Date.now(),
    })
  ).id;
  fetchMock.mockReset();
  mockToken.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  logs = [];
  const sink = (...a: unknown[]) => void logs.push(a.map(String).join(' '));
  jest.spyOn(console, 'info').mockImplementation(sink);
  jest.spyOn(console, 'log').mockImplementation(sink);
  jest.spyOn(console, 'error').mockImplementation(sink);
  jest.spyOn(process.stdout, 'write').mockImplementation((c) => (logs.push(String(c)), true));
});
afterEach(() => {
  jest.restoreAllMocks();
  global.fetch = realFetch;
  process.env = { ...savedEnv };
  resetBoConfigForTests();
});

async function code(res: Response) {
  return ((await res.json()) as { code: string }).code;
}

describe('liste fermée', () => {
  it('opération inconnue : 404, ni session ni API', async () => {
    for (const name of ['nope', 'constructor', '__proto__', 'deleteEverything']) {
      const res = await get(name);
      expect(res.status).toBe(404);
      expect(res.headers.get('content-type')).toBe('application/problem+json');
      expect(await code(res)).toBe('NOT_FOUND');
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockToken).not.toHaveBeenCalled();
  });

  it('méthode croisée : GET sur classifyAnomaly et POST sur getEvent rendent 404', async () => {
    expect((await get('classifyAnomaly', `?anomaly_id=${OP}`)).status).toBe(404);
    expect((await post('getEvent', '{}')).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockToken).not.toHaveBeenCalled();
  });
});

describe('validation des paramètres de chemin', () => {
  it.each([
    ['traversée', `?operator_id=${OP}&event_id=../../staff/me`],
    ['%2F', `?operator_id=${OP}&event_id=${encodeURIComponent('a/b')}%2F`],
    ['%2e%2e', `?operator_id=${OP}&event_id=%2e%2e%2fstaff`],
    ['vide', `?operator_id=${OP}&event_id=`],
    ['absent', `?operator_id=${OP}`],
    ['mal formé', `?operator_id=${OP}&event_id=1234`],
    ['retour chariot', `?operator_id=${OP}&event_id=${EV}%0d%0a`],
  ])('getEvent, %s : 400 sans appel', async (_n, qs) => {
    ok();
    const res = await get('getEvent', qs);
    expect(res.status).toBe(400);
    expect(await code(res)).toBe('VALIDATION_FAILED');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('party_kind hors énumération : 400', async () => {
    ok();
    const res = await get(
      'getPartyStatement',
      `?operator_id=${OP}&event_id=${EV}&party_kind=CUSTOMER`,
    );
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('party_kind valide : transmis', async () => {
    ok();
    fetchMock.mockResolvedValue(json({}));
    await get('getPartyStatement', `?operator_id=${OP}&event_id=${EV}&party_kind=MERCHANT`);
    expect(fetchMock.mock.calls[0][0]).toBe(
      `${API}/operators/${OP}/events/${EV}/statements/MERCHANT`,
    );
  });

  it('UUID en majuscules admis', async () => {
    ok();
    fetchMock.mockResolvedValue(json({}));
    const res = await get('getSale', `?transaction_id=${EV.toUpperCase()}`);
    expect(res.status).toBe(200);
  });
});

describe('appel de l’API', () => {
  it('URL exacte, Bearer, requête filtrée, jeton absent de la réponse', async () => {
    ok();
    fetchMock.mockResolvedValue(
      json({ items: [] }, 200, {
        'set-cookie': 'a=b',
        'x-powered-by': 'x',
        'x-request-id': 'upstream-id',
      }),
    );
    const res = await get('listEvents', `?operator_id=${OP}&limit=50&admin=1&bogus=2`);
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API}/operators/${OP}/events?limit=50`);
    expect(init.headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(init.redirect).toBe('manual');
    expect(init.method).toBe('GET');
    expect(String(url)).not.toContain('admin');
    const seen: string[] = [];
    res.headers.forEach((v, k) => seen.push(`${k}: ${v}`));
    expect(seen.join('\n')).not.toContain(TOKEN);
    expect(await res.text()).not.toContain(TOKEN);
  });

  it('seuls les en-têtes de la liste blanche sont relayés', async () => {
    ok();
    fetchMock.mockResolvedValue(
      json({}, 200, {
        'set-cookie': 'sid=evil',
        'x-powered-by': 'express',
        'access-control-allow-origin': '*',
        'idempotency-replayed': 'true',
        'retry-after': '3',
        'x-request-id': 'rid',
      }),
    );
    const res = await get('getStaffProfile');
    const names: string[] = [];
    res.headers.forEach((_v, k) => names.push(k));
    expect(names.sort()).toEqual(['cache-control', 'content-type', 'retry-after', 'x-request-id']);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it.each([403, 404, 409, 422, 429, 503])('problem+json %i relayé tel quel', async (status) => {
    ok();
    const body = { type: 't', title: 'x', status, code: 'X' };
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/problem+json', 'retry-after': '7' },
      }),
    );
    const res = await get('getSale', `?transaction_id=${EV}`);
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual(body);
    expect(res.headers.get('retry-after')).toBe('7');
    expect(res.headers.get('content-type')).toBe('application/problem+json');
  });

  it('CSV : content-type et content-disposition relayés', async () => {
    ok();
    fetchMock.mockResolvedValue(
      new Response('a,b\n1,2\n', {
        headers: {
          'content-type': 'text/csv',
          'content-disposition': 'attachment; filename="x.csv"',
          'x-unmapped-count': '3',
        },
      }),
    );
    const res = await get('exportAccounting', `?operator_id=${OP}&entity=LEDGER&format=csv`);
    expect(res.headers.get('content-type')).toBe('text/csv');
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="x.csv"');
    expect(res.headers.get('x-unmapped-count')).toBe('3');
    expect(await res.text()).toBe('a,b\n1,2\n');
    expect(fetchMock.mock.calls[0][0]).toBe(
      `${API}/operators/${OP}/accounting-exports?entity=LEDGER`,
    );
  });

  it('204 sans corps relayé', async () => {
    ok();
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    expect((await get('getStaffProfile')).status).toBe(204);
  });

  it('langue : Accept-Language en → en, sinon fr', async () => {
    ok();
    fetchMock.mockImplementation(async () => json({}));
    await get('getStaffProfile', '', { 'accept-language': 'en-GB,en;q=0.8' });
    await get('getStaffProfile', '', { 'accept-language': 'zz\r' });
    expect(fetchMock.mock.calls[0][1].headers['Accept-Language']).toBe('en');
    expect(fetchMock.mock.calls[1][1].headers['Accept-Language']).toBe('fr');
  });

  it('X-Request-Id : UUID reçu repris, autre valeur remplacée', async () => {
    ok();
    fetchMock.mockImplementation(async () => json({}));
    await get('getStaffProfile', '', { 'x-request-id': EV });
    await get('getStaffProfile', '', { 'x-request-id': 'not a uuid' });
    expect(fetchMock.mock.calls[0][1].headers['X-Request-Id']).toBe(EV);
    expect(fetchMock.mock.calls[1][1].headers['X-Request-Id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(fetchMock.mock.calls[1][1].headers['X-Request-Id']).not.toBe('not a uuid');
  });
});

describe('session', () => {
  it('sans session : 401 SESSION_EXPIRED, API non appelée', async () => {
    mockToken.mockResolvedValue({ ok: false, reason: 'NO_SESSION' });
    const res = await get('getStaffProfile');
    expect(res.status).toBe(401);
    expect(await code(res)).toBe('SESSION_EXPIRED');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('l’API rend 401 : 401 SESSION_EXPIRED et session supprimée', async () => {
    const store = getSessionStore();
    const s = await store.create({
      accessToken: TOKEN,
      accessTokenExpiresAt: Date.now() + 600_000,
      subject: 'sub-9',
      authTime: 0,
    });
    mockToken.mockResolvedValue({ ok: true, token: TOKEN, sessionId: s.id });
    fetchMock.mockResolvedValue(json({ code: 'UNAUTHENTICATED' }, 401));
    const res = await get('getStaffProfile');
    expect(res.status).toBe(401);
    expect(await code(res)).toBe('SESSION_EXPIRED');
    expect(await store.get(s.id)).toBeUndefined();
  });
});

describe('POST : protections et écritures', () => {
  const body = JSON.stringify({ reason: 'ok' });
  const key = '33333333-3333-4333-8333-333333333333';

  it('sans X-Requested-With : 403', async () => {
    ok();
    const res = await post(
      'classifyAnomaly',
      body,
      { origin: ORIGIN, 'idempotency-key': key },
      `?anomaly_id=${OP}`,
    );
    expect(res.status).toBe(403);
    expect(await code(res)).toBe('FORBIDDEN');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockToken).not.toHaveBeenCalled();
  });

  it('Origin étranger : 403', async () => {
    ok();
    const res = await post(
      'classifyAnomaly',
      body,
      { 'x-requested-with': 'bo', origin: 'https://evil.example', 'idempotency-key': key },
      `?anomaly_id=${OP}`,
    );
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sans Origin (même avec Referer) : 403', async () => {
    ok();
    const res = await post(
      'classifyAnomaly',
      body,
      { 'x-requested-with': 'bo', referer: `${ORIGIN}/fr`, 'idempotency-key': key },
      `?anomaly_id=${OP}`,
    );
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('avec les deux : transmis, avec Idempotency-Key et corps JSON', async () => {
    ok();
    fetchMock.mockResolvedValue(json({ ok: true }, 200));
    const res = await post(
      'classifyAnomaly',
      body,
      { ...postHeaders, 'idempotency-key': key },
      `?anomaly_id=${OP}`,
    );
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API}/anomalies/${OP}/classification`);
    expect(init.method).toBe('POST');
    expect(init.headers['Idempotency-Key']).toBe(key);
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({ reason: 'ok' });
  });

  it.each([
    ['absente', undefined],
    ['vide', ''],
    ['trop longue', 'k'.repeat(256)],
    ['avec espace', 'a b'],
    ['avec caractère de contrôle', 'abc\u0001'],
  ])('classifyAnomaly, Idempotency-Key %s : 400', async (_n, value) => {
    ok();
    const headers: Record<string, string> = { ...postHeaders };
    if (value !== undefined) headers['idempotency-key'] = value;
    const res = await post('classifyAnomaly', body, headers, `?anomaly_id=${OP}`);
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('Idempotency-Key jamais transmise à une autre opération', async () => {
    ok();
    fetchMock.mockResolvedValue(json({}));
    await post('searchCustomerByPhone', JSON.stringify({ phone: PHONE }), {
      ...postHeaders,
      'idempotency-key': key,
    });
    expect(fetchMock.mock.calls[0][1].headers['Idempotency-Key']).toBeUndefined();
  });

  it.each([
    ['tableau', '[1]'],
    ['texte', '"x"'],
    ['null', 'null'],
    ['JSON invalide', '{'],
    ['vide', ''],
    ['trop gros', JSON.stringify({ a: 'x'.repeat(17 * 1024) })],
  ])('corps %s : 400', async (_n, raw) => {
    ok();
    const res = await post('searchCustomerByPhone', raw);
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('GET n’exige pas d’Origin', async () => {
    ok();
    fetchMock.mockResolvedValue(json({}));
    expect((await get('getStaffProfile')).status).toBe(200);
  });
});

describe('API en panne', () => {
  it('fetch qui lève : 502 SERVICE_UNAVAILABLE', async () => {
    ok();
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    const res = await get('getStaffProfile');
    expect(res.status).toBe(502);
    expect(await code(res)).toBe('SERVICE_UNAVAILABLE');
  });

  it('délai dépassé : 502, signal de 15 s fourni', async () => {
    ok();
    fetchMock.mockImplementation(async (_u: string, init: { signal: AbortSignal }) => {
      expect(init.signal).toBeInstanceOf(AbortSignal);
      throw new DOMException('timeout', 'TimeoutError');
    });
    expect((await get('getStaffProfile')).status).toBe(502);
  });

  it.each([301, 302, 307])(
    'redirection %i de l’API : 502, non suivie, Location non relayée',
    async (status) => {
      ok();
      fetchMock.mockResolvedValue(
        new Response(null, { status, headers: { location: 'https://evil.example/' } }),
      );
      const res = await get('getStaffProfile');
      expect(res.status).toBe(502);
      expect(res.headers.get('location')).toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );
});

describe('journal', () => {
  it('searchCustomerByPhone : ni numéro, ni jeton, ni corps dans la sortie', async () => {
    ok();
    fetchMock.mockResolvedValue(json({ items: [{ phone: PHONE }] }));
    const res = await post(
      'searchCustomerByPhone',
      JSON.stringify({ phone: PHONE }),
      postHeaders,
      '?phone=%2B221771234567',
    );
    expect(res.status).toBe(200);
    const out = logs.join('\n');
    expect(out).toContain('searchCustomerByPhone');
    expect(out).not.toContain('771234567');
    expect(out).not.toContain(TOKEN);
    expect(out).not.toContain('phone');
    expect(out).not.toContain('Bearer');
  });

  it('une ligne JSON par appel avec les seuls champs prévus, aussi sur erreur', async () => {
    ok();
    await get('getEvent', `?operator_id=${OP}&event_id=bad&secret=Q`);
    const line = JSON.parse(logs.filter((l) => l.includes('bo.bff'))[0] as string);
    expect(Object.keys(line).sort()).toEqual([
      'durationMs',
      'event',
      'operationId',
      'requestId',
      'status',
    ]);
    expect(line.status).toBe(400);
    expect(logs.join('\n')).not.toContain('secret=Q');
  });
});

describe('délais (minuterie simulée)', () => {
  const QS = `?operator_id=${OP}&entity=LEDGER&format=csv`;
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  // Flux dont les morceaux arrivent aux dates données ; il s'arrête en erreur si le signal est coupé.
  function slowStream(signal: AbortSignal, chunks: [number, string][], end: boolean) {
    const enc = new TextEncoder();
    return new ReadableStream<Uint8Array>({
      start(c) {
        signal.addEventListener('abort', () => c.error(new Error('aborted')));
        for (const [at, text] of chunks) setTimeout(() => c.enqueue(enc.encode(text)), at);
        if (end) setTimeout(() => c.close(), Math.max(...chunks.map(([at]) => at)) + 1);
      },
    });
  }
  const hangUntilAbort = (_u: string, init: { signal: AbortSignal }) =>
    new Promise((_res, rej) =>
      init.signal.addEventListener('abort', () => rej(new Error('abort'))),
    );

  it('en-têtes au-delà de 15 s : 502', async () => {
    ok();
    fetchMock.mockImplementation(hangUntilAbort);
    const p = get('getStaffProfile');
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(14_999);
    await jest.advanceTimersByTimeAsync(2);
    expect((await p).status).toBe(502);
  });

  it('corps CSV lent mais < 120 s : complet', async () => {
    ok();
    fetchMock.mockImplementation(
      async (_u: string, init: { signal: AbortSignal }) =>
        new Response(
          slowStream(
            init.signal,
            [
              [0, 'a,b\n'],
              [60_000, '1,2\n'],
            ],
            true,
          ),
          {
            headers: { 'content-type': 'text/csv' },
          },
        ),
    );
    const res = await get('exportAccounting', QS);
    const text = res.text();
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(61_000);
    expect(await text).toBe('a,b\n1,2\n');
  });

  it('corps CSV au-delà de 120 s : flux interrompu et journalisé', async () => {
    ok();
    fetchMock.mockImplementation(
      async (_u: string, init: { signal: AbortSignal }) =>
        new Response(slowStream(init.signal, [[0, 'a,b\n']], false), {
          headers: { 'content-type': 'text/csv' },
        }),
    );
    const res = await get('exportAccounting', QS);
    const text = res.text().then(
      () => 'complet',
      () => 'interrompu',
    );
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(120_001);
    expect(await text).toBe('interrompu');
    expect(logs.join('\n')).toContain('bo.bff.stream_timeout');
  });

  it('opération JSON : 15 s au total, corps coupé au-delà', async () => {
    ok();
    fetchMock.mockImplementation(
      async (_u: string, init: { signal: AbortSignal }) =>
        new Response(slowStream(init.signal, [[0, '{']], false), {
          headers: { 'content-type': 'application/json' },
        }),
    );
    const res = await get('getStaffProfile');
    const text = res.text().then(
      () => 'complet',
      () => 'interrompu',
    );
    await jest.advanceTimersByTimeAsync(0);
    await jest.advanceTimersByTimeAsync(15_001);
    expect(await text).toBe('interrompu');
  });
});
