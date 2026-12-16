// Le journal du relais ne contient aucun corps : ni le code d'enrôlement (réponse), ni le PIN, ni le mot de
// passe SMTP (requêtes), ni la saisie reprise dans les `violations` d'une erreur 4xx de l'API.
import { NextRequest } from 'next/server';

jest.mock('@/server/auth/access-token', () => ({ getAccessToken: jest.fn() }));

import { POST } from '@/app/api/bff/[operation]/route';
import { getAccessToken } from '@/server/auth/access-token';
import { resetBoConfigForTests } from '@/server/config';
import { BFF_OPERATIONS, type BffOperation } from '@/server/bff/operations';
import { SESSION_COOKIE } from '@/server/session/cookie';
import { getSessionStore } from '@/server/session/store';

const ORIGIN = 'http://localhost:3100';
const API = 'http://api.example.internal/v1';
const ID = '11111111-1111-4111-8111-111111111111';
const KEY = '33333333-3333-4333-8333-333333333333';
const ENROLL_CODE = 'ENROLL-CODE-7Q9X-SECRET';
const PIN = '482915-PIN-SECRET';
const SMTP_PASSWORD = 'smtp-Passw0rd-SECRET!';
const CLAIM_CODE = 'CLAIM-CODE-ORDER-5K2M-SECRET';
const SECRETS = [ENROLL_CODE, PIN, SMTP_PASSWORD, CLAIM_CODE];

const mockToken = getAccessToken as jest.Mock;
const fetchMock = jest.fn();
const realFetch = global.fetch;
const savedEnv = { ...process.env };
let sid = '';
let logged: string[] = [];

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
  global.fetch = fetchMock as unknown as typeof fetch;
  logged = [];
  const capture = (...args: unknown[]) => {
    logged.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
  };
  for (const m of ['info', 'log', 'warn', 'error', 'debug'] as const) {
    jest.spyOn(console, m).mockImplementation(capture);
  }
});
afterEach(() => {
  jest.restoreAllMocks();
  global.fetch = realFetch;
  process.env = { ...savedEnv };
  resetBoConfigForTests();
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

async function call(name: keyof typeof BFF_OPERATIONS, body: unknown) {
  const op = BFF_OPERATIONS[name] as BffOperation;
  const qs = op.pathParams.map((p) => `${p}=${ID}`).join('&');
  const req = new NextRequest(`${ORIGIN}/api/bff/${name}?${qs}`, {
    method: 'POST',
    headers: {
      'x-requested-with': 'bo',
      origin: ORIGIN,
      'content-type': 'application/json',
      'idempotency-key': KEY,
      cookie: `${SESSION_COOKIE}=${sid}`,
    },
    body: JSON.stringify(body),
  });
  return POST(req, { params: Promise.resolve({ operation: name }) });
}

const expectNoSecret = () => {
  expect(logged.length).toBeGreaterThan(0); // le journal du relais a bien écrit : le test n'est pas vide
  for (const line of logged) for (const s of SECRETS) expect(line).not.toContain(s);
};

describe('journal du relais : aucun corps, aucun secret', () => {
  it('createDeviceEnrollmentCode : le code de la réponse n’est pas journalisé', async () => {
    fetchMock.mockResolvedValue(json(201, { id: ID, code: ENROLL_CODE }));
    const res = await call('createDeviceEnrollmentCode', { event_id: ID });
    expect(res.status).toBe(201);
    expect(await res.text()).toContain(ENROLL_CODE); // relayé au navigateur, jamais au journal
    expectNoSecret();
  });

  it('setVendorPin : le PIN tiré de la réponse n’est pas journalisé (aucun corps en requête)', async () => {
    fetchMock.mockResolvedValue(json(200, { id: ID, pin: PIN }));
    const res = await call('setVendorPin', {});
    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls[0][1].body).toBeUndefined();
    expect(await res.text()).toContain(PIN); // relayé au navigateur, jamais au journal
    expectNoSecret();
  });

  it('issueClaimCodeOrder : les codes de rattachement de la réponse ne sont ni journalisés ni mis en cache (A11)', async () => {
    fetchMock.mockResolvedValue(json(200, { batch_id: ID, codes: [CLAIM_CODE] }));
    const res = await call('issueClaimCodeOrder', {});
    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls[0][1].body).toBeUndefined();
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.text()).toContain(CLAIM_CODE); // relayé au navigateur, jamais au journal
    expectNoSecret();
  });

  it('setOperatorEmailSettings : le mot de passe SMTP n’est pas journalisé', async () => {
    fetchMock.mockResolvedValue(json(200, { host: 'smtp.example.org', password_set: true }));
    const res = await call('setOperatorEmailSettings', { password: SMTP_PASSWORD });
    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls[0][1].method).toBe('PUT');
    expectNoSecret();
  });

  it.each([['setOperatorEmailSettings', { password: SMTP_PASSWORD }, 'password']] as const)(
    '%s : une erreur 4xx qui reprend la saisie n’atteint pas le journal',
    async (name, body, field) => {
      const value = (body as Record<string, string>)[field];
      fetchMock.mockResolvedValue(
        json(422, {
          type: 'about:blank',
          title: 'Unprocessable',
          status: 422,
          code: 'VALIDATION_FAILED',
          violations: [{ field, rule: 'too_short', value, message: `valeur ${value} refusée` }],
        }),
      );
      const res = await call(name, body);
      expect(res.status).toBe(422);
      expectNoSecret();
    },
  );

  it('une erreur du réseau amont ne journalise pas le corps non plus', async () => {
    fetchMock.mockRejectedValue(new Error(`connexion refusée pour ${SMTP_PASSWORD}`));
    const res = await call('setOperatorEmailSettings', { password: SMTP_PASSWORD });
    expect(res.status).toBe(502);
    expectNoSecret();
  });

  it('chaque ligne du journal est un objet à champs fixes, sans corps', async () => {
    fetchMock.mockResolvedValue(json(200, { id: ID }));
    await call('setOperatorEmailSettings', { password: SMTP_PASSWORD });
    const lines = logged.map((l) => JSON.parse(l) as Record<string, unknown>);
    for (const l of lines) {
      expect(Object.keys(l).sort()).toEqual(
        ['durationMs', 'event', 'operationId', 'requestId', 'status', 'sub'].sort(),
      );
    }
  });
});
