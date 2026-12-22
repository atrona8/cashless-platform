// Relais de la photo du reçu (mission RS) : image seulement, demandée par l'application, jamais mise en cache.
import { NextRequest } from 'next/server';

jest.mock('@/server/auth/access-token', () => ({ getAccessToken: jest.fn() }));

import { GET } from '@/app/api/bff/[operation]/route';
import { getAccessToken } from '@/server/auth/access-token';
import { resetBoConfigForTests } from '@/server/config';
import { SESSION_COOKIE } from '@/server/session/cookie';

const ID = '11111111-1111-4111-8111-111111111111';
const mockToken = getAccessToken as jest.Mock;
const fetchMock = jest.fn();
const realFetch = global.fetch;
const savedEnv = { ...process.env };

beforeEach(() => {
  Object.assign(process.env, {
    BO_ENV: 'test',
    BO_PUBLIC_URL: 'http://localhost:3100',
    BO_API_BASE_URL: 'http://api.example.internal/v1',
    BO_OIDC_ISSUER: 'http://localhost:8180/realms/cashless',
    BO_OIDC_CLIENT_ID: 'back-office',
    BO_OIDC_CLIENT_SECRET: 'test-secret',
  });
  resetBoConfigForTests();
  fetchMock.mockReset();
  mockToken.mockReset();
  mockToken.mockResolvedValue({ ok: true, token: 'T', sessionId: 'sid' });
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(console, 'info').mockImplementation(() => undefined);
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.restoreAllMocks();
  global.fetch = realFetch;
  process.env = { ...savedEnv };
  resetBoConfigForTests();
});

const get = (headers: Record<string, string> = { 'x-requested-with': 'bo' }) =>
  GET(
    new NextRequest(`http://localhost:3100/api/bff/getOtherPaymentReceipt?other_payment_id=${ID}`, {
      headers: { cookie: `${SESSION_COOKIE}=sid`, ...headers },
    }),
    { params: Promise.resolve({ operation: 'getOtherPaymentReceipt' }) },
  );
const upstream = (status: number, type: string) =>
  new Response(new Uint8Array([137, 80]), {
    status,
    headers: { 'content-type': type, 'cache-control': 'max-age=600' },
  });

describe('relais de la photo du reçu', () => {
  it.each(['image/png', 'image/jpeg'])(
    '%s : relayée sans cache, nosniff, CSP fermée',
    async (t) => {
      fetchMock.mockResolvedValue(upstream(200, t));
      const res = await get();
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe(t);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('content-security-policy')).toBe("default-src 'none'; sandbox");
      expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([137, 80]));
      expect(String(fetchMock.mock.calls[0]![0])).toBe(
        `http://api.example.internal/v1/other-payments/${ID}/receipt`,
      );
    },
  );

  it('sans X-Requested-With (lien, balise, autre site) : 403, ni session ni API', async () => {
    const res = await get({});
    expect(res.status).toBe(403);
    expect(mockToken).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['text/html', 'image/svg+xml', 'application/json'])(
    'succès en %s : jamais relayé',
    async (type) => {
      fetchMock.mockResolvedValue(upstream(200, type));
      const res = await get();
      expect(res.status).toBe(502);
      expect(res.headers.get('content-type')).toBe('application/problem+json');
    },
  );

  const MAX = 2 * 1024 * 1024;
  const sized = (size: number, headers: Record<string, string> = {}) =>
    new Response(new Uint8Array(size), {
      status: 200,
      headers: { 'content-type': 'image/png', ...headers },
    });

  it('2 Mio : relayée en entier', async () => {
    fetchMock.mockResolvedValue(sized(MAX));
    const res = await get();
    expect(res.status).toBe(200);
    expect((await res.arrayBuffer()).byteLength).toBe(MAX);
  });

  it.each([
    ['sans longueur annoncée', {}],
    ['longueur annoncée fausse', { 'content-length': '10' }],
  ])('2 Mio et 1 octet, %s : 502, aucun octet de la photo', async (_n, headers) => {
    fetchMock.mockResolvedValue(sized(MAX + 1, headers));
    const res = await get();
    expect(res.status).toBe(502);
    expect(res.headers.get('content-type')).toBe('application/problem+json');
    expect((await res.arrayBuffer()).byteLength).toBeLessThan(1000);
  });

  it.each([403, 404, 410, 503])('refus %s de l’API : statut relayé', async (status) => {
    fetchMock.mockResolvedValue(upstream(status, 'application/problem+json'));
    const res = await get();
    expect(res.status).toBe(status);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
});
