// Mission AU, WP06 : paramètres texte du relais (`manufacturer`, `model`). Un refus rend 404, comme une opération
// inconnue, sans appel à l'API ; une valeur admise part encodée par `encodeURIComponent`.
import { NextRequest } from 'next/server';

jest.mock('@/server/auth/access-token', () => ({ getAccessToken: jest.fn() }));

import * as route from '@/app/api/bff/[operation]/route';
import { getAccessToken } from '@/server/auth/access-token';
import { resetBoConfigForTests } from '@/server/config';
import { SESSION_COOKIE } from '@/server/session/cookie';
import { getSessionStore } from '@/server/session/store';

const ORIGIN = 'http://localhost:3100';
const API = 'http://api.example.internal/v1';
const mockToken = getAccessToken as jest.Mock;
const fetchMock = jest.fn();
const realFetch = global.fetch;
const savedEnv = { ...process.env };
let sid = '';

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
  sid = (
    await getSessionStore().create({
      accessToken: 'TOKEN',
      accessTokenExpiresAt: Date.now() + 600_000,
      subject: 'sub-1',
      authTime: Date.now(),
    })
  ).id;
  mockToken.mockReset();
  mockToken.mockResolvedValue({ ok: true, token: 'TOKEN', sessionId: sid });
  fetchMock.mockReset();
  fetchMock.mockImplementation(
    async () =>
      new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }),
  );
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(console, 'info').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.restoreAllMocks();
  global.fetch = realFetch;
  process.env = { ...savedEnv };
  resetBoConfigForTests();
});

const ctx = (operation: string) => ({ params: Promise.resolve({ operation }) });
const call = (name: string, manufacturer: string, model: string) =>
  route.POST(
    new NextRequest(
      `${ORIGIN}/api/bff/${name}?manufacturer=${encodeURIComponent(manufacturer)}&model=${encodeURIComponent(model)}`,
      {
        method: 'POST',
        headers: {
          'x-requested-with': 'bo',
          origin: ORIGIN,
          'content-type': 'application/json',
          cookie: `${SESSION_COOKIE}=${sid}`,
        },
        body: name === 'deletePhoneModel' ? undefined : '{}',
      },
    ),
    ctx(name),
  );

const OPS = ['upsertPhoneModel', 'deletePhoneModel'] as const;

describe('paramètres texte : refus en 404, aucun appel amont', () => {
  const refused: [string, string][] = [
    ['une barre oblique', 'a/b'],
    ['une barre oblique inverse', 'a\\b'],
    ['deux points', 'a..b'],
    ['un chemin remonté', '../x'],
    ['un point d’interrogation', 'a?b'],
    ['un dièse', 'a#b'],
    ['un pourcentage (encodage double)', 'a%2Fb'],
    ['un saut de ligne', 'a\nb'],
    ['un retour chariot', 'a\rb'],
    ['une tabulation', 'a\tb'],
    ['un octet nul', 'a\u0000b'],
    ['un caractère de contrôle C1', 'a\u0085b'],
    ['un point seul (segment supprimé par fetch)', '.'],
    ['des points seuls', '...'],
    ['le vide', ''],
    ['101 caractères', 'x'.repeat(101)],
  ];
  for (const op of OPS) {
    for (const field of ['manufacturer', 'model'] as const) {
      it.each(refused)(`${op}, ${field} : %s`, async (_label, bad) => {
        const res = await call(
          op,
          field === 'manufacturer' ? bad : 'ok',
          field === 'model' ? bad : 'ok',
        );
        expect(res.status).toBe(404);
        expect(fetchMock).not.toHaveBeenCalled();
      });
    }
  }

  it('un paramètre texte absent : 404', async () => {
    const res = await route.POST(
      new NextRequest(`${ORIGIN}/api/bff/upsertPhoneModel?manufacturer=Samsung`, {
        method: 'POST',
        headers: {
          'x-requested-with': 'bo',
          origin: ORIGIN,
          'content-type': 'application/json',
          cookie: `${SESSION_COOKIE}=${sid}`,
        },
        body: '{}',
      }),
      ctx('upsertPhoneModel'),
    );
    expect(res.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('paramètres texte : valeurs admises, chemin amont encodé', () => {
  it('100 caractères et 1 caractère passent', async () => {
    expect((await call('deletePhoneModel', 'x'.repeat(100), 'y')).status).toBe(200);
  });

  it('espace, accent et plus sont encodés vers l’API, méthode PUT', async () => {
    const res = await call('upsertPhoneModel', 'Sam sung', 'Galaxy é+ 5G');
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API}/phone-models/Sam%20sung/Galaxy%20%C3%A9%2B%205G`);
    expect(init.method).toBe('PUT');
    expect(init.headers['Idempotency-Key']).toBeUndefined();
  });

  it('deletePhoneModel part en DELETE sans corps', async () => {
    const res = await call('deletePhoneModel', 'Xiaomi', 'Redmi Note 12');
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API}/phone-models/Xiaomi/Redmi%20Note%2012`);
    expect(init.method).toBe('DELETE');
    expect(init.body).toBeUndefined();
  });
});
