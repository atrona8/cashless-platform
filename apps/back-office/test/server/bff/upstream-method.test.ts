// 14e : le navigateur n'envoie que POST au relais ; la méthode envoyée à l'API est PATCH/PUT pour
// quatre opérations seulement (`upstream`), POST ailleurs. Le relais n'expose ni PATCH ni PUT, et
// `step` est énuméré.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NextRequest } from 'next/server';

jest.mock('@/server/auth/access-token', () => ({ getAccessToken: jest.fn() }));

import * as route from '@/app/api/bff/[operation]/route';
import { getAccessToken } from '@/server/auth/access-token';
import { resetBoConfigForTests } from '@/server/config';
import { BFF_OPERATIONS, type BffOperation } from '@/server/bff/operations';
import { SESSION_COOKIE } from '@/server/session/cookie';
import { getSessionStore } from '@/server/session/store';

const ORIGIN = 'http://localhost:3100';
const API = 'http://api.example.internal/v1';
const ID = '11111111-1111-4111-8111-111111111111';
const KEY = '33333333-3333-4333-8333-333333333333';
const UPSTREAM_14E = {
  updateEvent: 'PATCH',
  setEventOfflinePolicy: 'PUT',
  setDeviceOfflinePolicy: 'PUT',
  setOperatorEmailSettings: 'PUT',
  // 14i : un PUT et le seul DELETE du relais (reçu en POST sans corps).
  setRoyaltyContestDelay: 'PUT',
  removeClosedDay: 'DELETE',
  // 14k : le choix du moyen de paiement d'un événement (PUT du contrat).
  setEventPspSelection: 'PUT',
  // 14m : le compte SMS du prestataire (deux PUT du contrat).
  setOperatorSmsAccount: 'PUT',
  setOperatorSmsAccountState: 'PUT',
  // Mission K : le profil du personnel (deux PUT, un DELETE du contrat).
  putMyStaffUserProfile: 'PUT',
  putMyStaffProfilePhoto: 'PUT',
  deleteMyStaffProfilePhoto: 'DELETE',
  // Audit AU-5 : le catalogue (deux PATCH, un PUT du contrat).
  updateCatalogItem: 'PATCH',
  updateCatalogCategory: 'PATCH',
  setCatalogPolicy: 'PUT',
  // Audit AU, WP06 : huit écritures à clé d'idempotence (PUT et PATCH du contrat). Les deux sans clé
  // (`upsertPhoneModel`, `deletePhoneModel`) sont dans `text-params.test.ts`.
  setOfflineCeiling: 'PUT',
  setOrganizerOfflinePolicy: 'PUT',
  updateOperator: 'PATCH',
  updateOrganizer: 'PATCH',
  updateMerchant: 'PATCH',
  updateParticipation: 'PATCH',
  renamePointOfSale: 'PATCH',
  updateMediaBatch: 'PATCH',
  // Mission AL, WP11 : les points de vente d'un vendeur (PUT du contrat).
  setVendorPosAccess: 'PUT',
  // Mission AL, WP13 : l'autorisation des comptes SMS des prestataires (PUT du contrat).
  setPlatformSmsPolicy: 'PUT',
} as const;

/** Sans clé d'idempotence au contrat : exclues de la boucle des écritures à clé (texte : `text-params.test.ts`). */
const UPSTREAM_AU_WITHOUT_KEY = ['upsertPhoneModel', 'deletePhoneModel'] as const;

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
const HEADERS = {
  'x-requested-with': 'bo',
  origin: ORIGIN,
  'content-type': 'application/json',
  'idempotency-key': KEY,
};

function request(op: string, qs: string, method = 'POST', body: string | null = '{}') {
  return new NextRequest(`${ORIGIN}/api/bff/${op}?${qs}`, {
    method,
    headers: { ...HEADERS, cookie: `${SESSION_COOKIE}=${sid}` },
    body: method === 'GET' ? undefined : (body ?? undefined),
  });
}
const idsQs = (op: BffOperation, step = 'BREAKAGE') =>
  op.pathParams
    .map((p) => `${p}=${p === 'step' ? step : (op.enumParams?.[p]?.[0] ?? ID)}`)
    .join('&');

describe('lecture à authentification récente (ADR-434)', () => {
  const reauth = () =>
    new Response('{"status":401,"code":"REAUTH_REQUIRED"}', {
      status: 401,
      headers: { 'content-type': 'application/problem+json' },
    });
  const read = (op: string) => route.GET(request(op, '', 'GET'), ctx(op));

  it('getPlatformSmsPolicy : REAUTH_REQUIRED relayé, session gardée', async () => {
    fetchMock.mockImplementation(async () => reauth());
    const res = await read('getPlatformSmsPolicy');
    expect([res.status, ((await res.json()) as { code: string }).code]).toEqual([
      401,
      'REAUTH_REQUIRED',
    ]);
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(await getSessionStore().get(sid)).toBeDefined();
  });

  it('seule lecture ainsi déclarée ; ailleurs un 401 de l’API ferme la session', async () => {
    const declared = Object.entries(BFF_OPERATIONS)
      .filter(([, o]) => 'recentAuthRead' in o)
      .map(([n]) => n);
    expect(declared).toEqual(['getPlatformSmsPolicy']);
    fetchMock.mockImplementation(async () => reauth());
    const res = await read('getPlatformIdentitySettings');
    expect(((await res.json()) as { code: string }).code).toBe('SESSION_EXPIRED');
  });
});

describe('méthode envoyée à l’API (upstream)', () => {
  it.each(Object.entries(UPSTREAM_14E))(
    '%s : reçue en POST, envoyée en %s',
    async (name, method) => {
      const op = BFF_OPERATIONS[name as keyof typeof UPSTREAM_14E] as BffOperation;
      expect(op.method).toBe('POST');
      const res = await route.POST(
        request(name, idsQs(op), 'POST', op.body === 'none' ? null : '{}'),
        ctx(name),
      );
      expect(res.status).toBe(200);
      const [url, init] = fetchMock.mock.calls[0];
      expect(init.method).toBe(method);
      expect(init.body).toBe(op.body === 'none' ? undefined : '{}');
      expect(init.headers['Idempotency-Key']).toBe(KEY);
      expect(url).toContain(API);
    },
  );

  it('toute autre écriture est envoyée en POST', async () => {
    const others = (Object.entries(BFF_OPERATIONS) as [string, BffOperation][]).filter(
      ([n, o]) =>
        o.write &&
        o.method === 'POST' &&
        !(n in UPSTREAM_14E) &&
        !(UPSTREAM_AU_WITHOUT_KEY as readonly string[]).includes(n),
    );
    expect(others.length).toBeGreaterThan(0);
    for (const [name, op] of others) {
      if (op.body === 'csv' || op.intParams) continue;
      fetchMock.mockClear();
      const res = await route.POST(
        request(name, idsQs(op), 'POST', op.body === 'none' ? null : '{}'),
        ctx(name),
      );
      expect([name, res.status]).toEqual([name, 200]);
      expect([name, fetchMock.mock.calls[0][1].method]).toEqual([name, 'POST']);
    }
  });

  it('seules les entrées de la liste portent upstream', () => {
    const names = Object.entries(BFF_OPERATIONS)
      .filter(([, o]) => 'upstream' in o)
      .map(([n]) => n)
      .sort();
    expect(names).toEqual([...Object.keys(UPSTREAM_14E), ...UPSTREAM_AU_WITHOUT_KEY].sort());
  });
});

describe('le navigateur ne peut pas envoyer PATCH ni PUT', () => {
  it('route.ts n’exporte ni PATCH ni PUT (lecture du fichier et du module)', () => {
    const source = readFileSync(
      resolve(__dirname, '../../../src/app/api/bff/[operation]/route.ts'),
      'utf8',
    );
    const exported = [
      ...source.matchAll(/^export\s+(?:const|async function|function)\s+(\w+)/gm),
    ].map((m) => m[1]);
    expect(exported.sort()).toEqual(['GET', 'POST', 'dynamic']);
    expect(source).not.toMatch(/export\s*\{[^}]*\b(PATCH|PUT|DELETE)\b/);
    expect('PATCH' in route).toBe(false);
    expect('PUT' in route).toBe(false);
    expect(Object.keys(route).sort()).toEqual(['GET', 'POST', 'dynamic']);
  });

  it.each(['PATCH', 'PUT', 'DELETE'])('un %s vers le relais n’a pas de gestionnaire', (method) => {
    expect((route as Record<string, unknown>)[method]).toBeUndefined();
  });

  it('GET sur une écriture (updateEvent) : 404, aucun appel amont', async () => {
    const res = await route.GET(
      request('updateEvent', `operator_id=${ID}&event_id=${ID}`, 'GET'),
      ctx('updateEvent'),
    );
    expect(res.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('step : énumération ClosingStep', () => {
  it.each(['BREAKAGE2', '', 'breakage', ID, 'BREAKAGE ', '../x'])(
    '%j : 400, aucun appel',
    async (bad) => {
      for (const name of ['previewEventClosingStep', 'executeEventClosingStep'] as const) {
        const op = BFF_OPERATIONS[name] as BffOperation;
        const qs = idsQs(op, encodeURIComponent(bad));
        const res =
          op.method === 'GET'
            ? await route.GET(request(name, qs, 'GET'), ctx(name))
            : await route.POST(request(name, qs, 'POST', null), ctx(name));
        expect([name, res.status]).toEqual([name, 400]);
      }
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it.each([
    'PITCH_FEES',
    'OPERATOR_FEE',
    'PLATFORM_FEE',
    'BREAKAGE',
    'DEPOSIT_FORFEIT',
    'PROMO_EXPIRY',
  ])('%s : relayée', async (step) => {
    const op = BFF_OPERATIONS.previewEventClosingStep as BffOperation;
    const res = await route.GET(
      request('previewEventClosingStep', idsQs(op, step), 'GET'),
      ctx('previewEventClosingStep'),
    );
    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls[0][0]).toContain(`/closing-steps/${step}/preview`);
    expect(fetchMock.mock.calls[0][1].method).toBe('GET');
  });

  it('executeEventClosingStep : POST sans corps, relayé en POST', async () => {
    const op = BFF_OPERATIONS.executeEventClosingStep as BffOperation;
    const res = await route.POST(
      request('executeEventClosingStep', idsQs(op, 'PLATFORM_FEE'), 'POST', null),
      ctx('executeEventClosingStep'),
    );
    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
    expect(fetchMock.mock.calls[0][1].body).toBeUndefined();
  });
});
