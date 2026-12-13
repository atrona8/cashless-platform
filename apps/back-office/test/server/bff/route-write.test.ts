// Relais des écritures : ordre des contrôles (opération → méthode → session → réauthentification récente →
// clé d'idempotence → corps → appel API), bornes de corps, aucun jeton vers le navigateur.
import { NextRequest } from 'next/server';

jest.mock('@/server/auth/access-token', () => ({ getAccessToken: jest.fn() }));

import { GET, POST } from '@/app/api/bff/[operation]/route';
import { getAccessToken } from '@/server/auth/access-token';
import { resetBoConfigForTests } from '@/server/config';
import { BFF_OPERATIONS, type BffOperation } from '@/server/bff/operations';
// Bornes écrites en dur : une borne relevée dans le code doit faire échouer ces tests.
const MAX_BODY_BYTES = 16 * 1024;
const MAX_CSV_BYTES = 1024 * 1024;
import { SESSION_COOKIE } from '@/server/session/cookie';
import { getSessionStore } from '@/server/session/store';

const ORIGIN = 'http://localhost:3100';
const API = 'http://api.example.internal/v1';
const TOKEN = 'ACCESS-TOKEN-SECRET-xyz';
const ID = '11111111-1111-4111-8111-111111111111';
const KEY = '33333333-3333-4333-8333-333333333333';

const mockToken = getAccessToken as jest.Mock;
const fetchMock = jest.fn();
const realFetch = global.fetch;
const savedEnv = { ...process.env };
let sid = '';

const setAuthAge = (ms: number) => getSessionStore().update(sid, { authTime: Date.now() - ms });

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
      accessToken: TOKEN,
      accessTokenExpiresAt: Date.now() + 600_000,
      subject: 'sub-1',
      authTime: Date.now(),
    })
  ).id;
  mockToken.mockReset();
  mockToken.mockResolvedValue({ ok: true, token: TOKEN, sessionId: sid });
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(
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
const JSON_HEADERS = {
  'x-requested-with': 'bo',
  origin: ORIGIN,
  'content-type': 'application/json',
};

function post(
  op: string,
  init: {
    headers?: Record<string, string>;
    body?: BodyInit | null;
    qs?: string;
    duplex?: boolean;
  } = {},
) {
  const headers = new Headers(init.headers ?? { ...JSON_HEADERS, 'idempotency-key': KEY });
  headers.set('cookie', `${SESSION_COOKIE}=${sid}`);
  const request = new NextRequest(`${ORIGIN}/api/bff/${op}${init.qs ?? ''}`, {
    method: 'POST',
    headers,
    body: init.body === undefined ? '{}' : init.body,
    ...(init.duplex ? { duplex: 'half' } : {}),
  } as ConstructorParameters<typeof NextRequest>[1]);
  return { request, send: () => POST(request, ctx(op)) };
}
const problem = async (res: Response) => (await res.json()) as { code: string; status: number };

const QS = `?operator_id=${ID}&media_id=${ID}`;

describe('garde de réauthentification récente', () => {
  it('authTime à 301 s : 401 REAUTH_REQUIRED, API non appelée, corps non lu', async () => {
    await setAuthAge(301_000);
    const { request, send } = post('blacklistMedia', { qs: QS });
    const text = jest.spyOn(request, 'text');
    const res = await send();
    expect(res.status).toBe(401);
    expect(res.headers.get('content-type')).toBe('application/problem+json');
    expect(await problem(res)).toMatchObject({ status: 401, code: 'REAUTH_REQUIRED' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(text).not.toHaveBeenCalled();
  });

  it('authTime à 299 s : relayée avec la clé', async () => {
    await setAuthAge(299_000);
    const res = await post('blacklistMedia', { qs: QS }).send();
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].headers['Idempotency-Key']).toBe(KEY);
  });

  it('authTime absent ou dans le futur lointain : REAUTH_REQUIRED, API non appelée', async () => {
    for (const age of [Number.NaN, -120_000]) {
      await setAuthAge(age);
      const res = await post('blacklistMedia', { qs: QS }).send();
      expect([res.status, (await problem(res)).code]).toEqual([401, 'REAUTH_REQUIRED']);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('classifyAnomaly est sous la garde', async () => {
    await setAuthAge(301_000);
    const res = await post('classifyAnomaly', { qs: `?anomaly_id=${ID}` }).send();
    expect((await problem(res)).code).toBe('REAUTH_REQUIRED');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  const writes = Object.entries(BFF_OPERATIONS as Record<string, BffOperation>).filter(
    ([, o]) => o.write && o.method === 'POST',
  );
  it.each(writes)('%s : ancienne → 401 sans appel ; récente → relayée', async (name, op) => {
    const val = (p: string) => (op.intParams?.[p] ? '7' : (op.enumParams?.[p]?.[0] ?? ID));
    const qs = '?' + op.pathParams.map((p) => `${p}=${val(p)}`).join('&');
    const kind = op.body === 'csv' ? { 'content-type': 'text/csv' } : {};
    const headers = { ...JSON_HEADERS, ...kind, 'idempotency-key': KEY };
    const body = op.body === 'none' ? null : op.body === 'csv' ? 'a,b\n1,2\n' : '{}';
    await setAuthAge(301_000);
    const stale = await post(name, { headers, body, qs }).send();
    expect((await problem(stale)).code).toBe('REAUTH_REQUIRED');
    expect(fetchMock).not.toHaveBeenCalled();
    await setAuthAge(10_000);
    const fresh = await post(name, { headers, body, qs }).send();
    expect(fresh.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API}${op.path.replace(/\{(\w+)\}/g, (_, n: string) => val(n))}`);
    expect(init.method).toBe(op.upstream ?? 'POST');
    // `createPlatformAdmin` : pas de clé au contrat, aucune n'est transmise (14k).
    expect(init.headers['Idempotency-Key']).toBe(op.idempotent ? KEY : undefined);
  });

  // 14m (ADR-337) : `listOperatorAuditEvents` est une LECTURE sous la garde d'authentification récente, avec un motif
  // en en-tête (`X-Audit-Reason`) obligatoire pour elle seule et jamais relayé pour une autre opération.
  describe('14m : lecture croisée de l’audit (motif en en-tête)', () => {
    const REASON = 'Demande%20du%20support%20n%C2%B0%2042';
    const auditGet = (headers: Record<string, string> = {}, op = 'listOperatorAuditEvents') =>
      GET(
        new NextRequest(`${ORIGIN}/api/bff/${op}?operator_id=${ID}`, {
          headers: { cookie: `${SESSION_COOKIE}=${sid}`, ...headers },
        }),
        ctx(op),
      );

    it('authentification ancienne : 401 REAUTH_REQUIRED, API non appelée', async () => {
      await setAuthAge(301_000);
      const res = await auditGet({ 'x-audit-reason': REASON });
      expect((await problem(res)).code).toBe('REAUTH_REQUIRED');
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([undefined, 'court', 'a'.repeat(1501), 'avec espace et accent é'])(
      'motif absent ou invalide (%j) : 400, API non appelée',
      async (reason) => {
        await setAuthAge(10_000);
        const res = await auditGet(reason === undefined ? {} : { 'x-audit-reason': reason });
        expect(res.status).toBe(400);
        expect(fetchMock).not.toHaveBeenCalled();
      },
    );

    it('récente et motif valide : relayée avec X-Audit-Reason', async () => {
      await setAuthAge(10_000);
      const res = await auditGet({ 'x-audit-reason': REASON });
      expect(res.status).toBe(200);
      expect(fetchMock.mock.calls[0][1].headers['X-Audit-Reason']).toBe(REASON);
      expect(fetchMock.mock.calls[0][1].method).toBe('GET');
    });

    it('X-Audit-Reason n’est relayé pour aucune autre opération', async () => {
      await setAuthAge(10_000);
      const res = await GET(
        new NextRequest(`${ORIGIN}/api/bff/getPlatformOverview`, {
          headers: { cookie: `${SESSION_COOKIE}=${sid}`, 'x-audit-reason': REASON },
        }),
        ctx('getPlatformOverview'),
      );
      expect(res.status).toBe(200);
      expect(fetchMock.mock.calls[0][1].headers['X-Audit-Reason']).toBeUndefined();
      const others = (Object.entries(BFF_OPERATIONS) as [string, BffOperation][])
        .filter(([, o]) => o.auditReason)
        .map(([n]) => n);
      expect(others).toEqual(['listOperatorAuditEvents']);
    });

    it('le motif n’est jamais journalisé', async () => {
      await setAuthAge(10_000);
      const logs: string[] = [];
      jest.spyOn(console, 'info').mockImplementation((...a) => void logs.push(a.join(' ')));
      await auditGet({ 'x-audit-reason': REASON });
      expect(logs.join(' ')).not.toContain(REASON);
    });
  });

  it('14m : resendCashierAccess, réponse jamais mise en cache ni journalisée', async () => {
    await setAuthAge(10_000);
    const SECRET = 'CODE-CAISSIER-12345678';
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ code: SECRET }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    const logs: string[] = [];
    for (const m of ['info', 'log', 'warn', 'error', 'debug'] as const) {
      jest.spyOn(console, m).mockImplementation((...a) => void logs.push(a.join(' ')));
    }
    expect(BFF_OPERATIONS.resendCashierAccess.write).toBe(true);
    const res = await post('resendCashierAccess', {
      qs: `?operator_id=${ID}&user_id=${ID}`,
      body: null,
    }).send();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.text()).toContain(SECRET);
    expect(logs.join(' ')).not.toContain(SECRET);
  });

  it('une lecture n’est pas soumise à la garde (GET et recherche par téléphone)', async () => {
    await setAuthAge(3_600_000);
    const get = await GET(
      new NextRequest(`${ORIGIN}/api/bff/getStaffProfile`, {
        headers: { cookie: `${SESSION_COOKIE}=${sid}` },
      }),
      ctx('getStaffProfile'),
    );
    expect(get.status).toBe(200);
    const search = await post('searchCustomerByPhone', {
      body: '{"phone":"+221771234567"}',
    }).send();
    expect(search.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('ordre des contrôles', () => {
  it('opération inconnue avant la session ; méthode avant la session', async () => {
    const unknown = await post('deleteEverything').send();
    expect(unknown.status).toBe(404);
    const wrongMethod = await post('listMedia', { qs: `?operator_id=${ID}` }).send();
    expect(wrongMethod.status).toBe(404);
    expect(mockToken).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('session avant réauthentification : sans session, SESSION_EXPIRED', async () => {
    mockToken.mockResolvedValue({ ok: false, reason: 'NO_SESSION' });
    await setAuthAge(900_000);
    const res = await post('blacklistMedia', { qs: QS }).send();
    expect(await problem(res)).toMatchObject({ status: 401, code: 'SESSION_EXPIRED' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('réauthentification avant clé : authentification ancienne ET sans clé → REAUTH_REQUIRED', async () => {
    await setAuthAge(301_000);
    const res = await post('blacklistMedia', { qs: QS, headers: JSON_HEADERS }).send();
    expect((await problem(res)).code).toBe('REAUTH_REQUIRED');
  });

  it('clé avant corps : sans clé, 400 et le corps n’est pas lu', async () => {
    const { request, send } = post('blacklistMedia', { qs: QS, headers: JSON_HEADERS });
    const text = jest.spyOn(request, 'text');
    const res = await send();
    expect((await problem(res)).code).toBe('VALIDATION_FAILED');
    expect(text).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('clé absente, vide ou invalide : refus avant l’API, pour chaque écriture', async () => {
    for (const key of [undefined, '', 'a b', 'é'.repeat(3), 'x'.repeat(256)]) {
      const headers: Record<string, string> = { ...JSON_HEADERS };
      if (key !== undefined) headers['idempotency-key'] = key;
      const res = await post('suspendDevice', { qs: `?device_id=${ID}`, headers }).send();
      expect(res.status).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('bornes de corps', () => {
  it('JSON de 16 Kio accepté, 16 Kio + 1 refusé sans appel', async () => {
    const pad = (n: number) => JSON.stringify({ note: 'x'.repeat(n - 11) });
    expect(pad(MAX_BODY_BYTES)).toHaveLength(MAX_BODY_BYTES);
    expect(
      (await post('blacklistMedia', { qs: QS, body: pad(MAX_BODY_BYTES) }).send()).status,
    ).toBe(200);
    fetchMock.mockClear();
    const res = await post('blacklistMedia', { qs: QS, body: pad(MAX_BODY_BYTES + 1) }).send();
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // OP-N246, point 5 (levé) : le corps JSON est lu en flux et coupé à la borne, quel que soit Content-Length.
  it('JSON : Content-Length mensonger, la borne tient sur les octets réellement lus', async () => {
    const headers = { ...JSON_HEADERS, 'idempotency-key': KEY, 'content-length': '10' };
    const body = JSON.stringify({ note: 'x'.repeat(MAX_BODY_BYTES) });
    const res = await post('blacklistMedia', { qs: QS, headers, body }).send();
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('JSON : flux sans fin ni Content-Length, lecture interrompue juste après la borne', async () => {
    let pulled = 0;
    const chunk = new Uint8Array(1024).fill(32);
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        if (pulled > 100_000) return controller.close();
        controller.enqueue(chunk);
      },
    });
    const res = await post('blacklistMedia', {
      qs: QS,
      headers: { ...JSON_HEADERS, 'idempotency-key': KEY },
      body: stream,
      duplex: true,
    }).send();
    expect(res.status).toBe(400);
    expect(pulled).toBeLessThan(MAX_BODY_BYTES / chunk.length + 8);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  const csvQs = `?ledger_id=${ID}&account_id=${ID}&source=BANK&statement_date=2026-12-01&closing_balance=100&evil=1`;
  const csvHeaders = { ...JSON_HEADERS, 'content-type': 'text/csv', 'idempotency-key': KEY };

  it('CSV de 1 Mio accepté (corps transmis tel quel, trois paramètres de requête seulement)', async () => {
    const body = 'a'.repeat(MAX_CSV_BYTES);
    const res = await post('importAccountStatement', {
      qs: csvQs,
      headers: csvHeaders,
      body,
    }).send();
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      `${API}/ledgers/${ID}/accounts/${ID}/statements?source=BANK&statement_date=2026-12-01&closing_balance=100`,
    );
    expect(init.headers['Content-Type']).toMatch(/^text\/csv/);
    expect(init.body).toBe(body);
  });

  it('CSV de 1 Mio + 1 octet refusé sans appel, même sans Content-Length', async () => {
    const body = 'a'.repeat(MAX_CSV_BYTES + 1);
    const res = await post('importAccountStatement', {
      qs: csvQs,
      headers: csvHeaders,
      body,
    }).send();
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('Content-Length mensonger : la borne tient sur les octets réellement lus', async () => {
    const headers = { ...csvHeaders, 'content-length': '10' };
    const body = 'a'.repeat(MAX_CSV_BYTES + 1);
    const res = await post('importAccountStatement', { qs: csvQs, headers, body }).send();
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('flux sans fin : lecture interrompue juste après la borne', async () => {
    let pulled = 0;
    const chunk = new Uint8Array(64 * 1024).fill(97);
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        if (pulled > 10_000) return controller.close();
        controller.enqueue(chunk);
      },
    });
    const res = await post('importAccountStatement', {
      qs: csvQs,
      headers: csvHeaders,
      body: stream,
      duplex: true,
    }).send();
    expect(res.status).toBe(400);
    expect(pulled).toBeLessThan(MAX_CSV_BYTES / chunk.length + 8);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('CSV sans content-type text/csv, ou corps vide : refusé', async () => {
    const asJson = { ...csvHeaders, 'content-type': 'application/json' };
    expect(
      (await post('importAccountStatement', { qs: csvQs, headers: asJson, body: 'a,b' }).send())
        .status,
    ).toBe(400);
    expect(
      (await post('importAccountStatement', { qs: csvQs, headers: csvHeaders, body: '' }).send())
        .status,
    ).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('recoverMedia : aucun corps lu ni transmis', async () => {
    const { request, send } = post('recoverMedia', { qs: QS, body: 'ignoré' });
    const text = jest.spyOn(request, 'text');
    expect((await send()).status).toBe(200);
    expect(text).not.toHaveBeenCalled();
    expect(fetchMock.mock.calls[0][1].body).toBeUndefined();
  });
});

describe('aucun jeton vers le navigateur (NFR-001)', () => {
  it('ni Authorization ni jeton dans la réponse ou les journaux', async () => {
    const logs: string[] = [];
    jest.spyOn(console, 'info').mockImplementation((...a) => void logs.push(a.join(' ')));
    const res = await post('blacklistMedia', { qs: QS }).send();
    const all = [...res.headers.entries()].flat().join(' ') + (await res.text()) + logs.join(' ');
    expect(all).not.toContain(TOKEN);
    expect(res.headers.get('authorization')).toBeNull();
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${TOKEN}`);
  });

  it('corps de createKycVerification jamais journalisé', async () => {
    const logs: string[] = [];
    jest.spyOn(console, 'info').mockImplementation((...a) => void logs.push(a.join(' ')));
    await post('createKycVerification', { body: '{"document_number":"SECRET-DOC-42"}' }).send();
    expect(logs.join(' ')).not.toContain('SECRET-DOC-42');
  });
});

// Mission 14f, WP05 : l'API refuse elle aussi (`401 REAUTH_REQUIRED`) quand `auth_time` du jeton d'accès est périmé
// (`setOperatorEmailSettings`, `sendOperatorTestEmail`). Ce 401 n'est pas une session morte : la session reste et la
// réponse est celle de la garde du relais. Le comportement est celui de toute écriture : `blacklistMedia` sert ici.
describe('401 REAUTH_REQUIRED venu de l’API', () => {
  const upstream401 = (code: string) =>
    new Response(JSON.stringify({ code, status: 401 }), {
      status: 401,
      headers: { 'content-type': 'application/problem+json' },
    });

  it('écriture : relayé en REAUTH_REQUIRED, session conservée, cookie inchangé', async () => {
    fetchMock.mockResolvedValue(upstream401('REAUTH_REQUIRED'));
    const res = await post('blacklistMedia', { qs: QS }).send();
    expect(await problem(res)).toMatchObject({ status: 401, code: 'REAUTH_REQUIRED' });
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(await getSessionStore().get(sid)).toBeDefined();
  });

  it('tout autre 401 de l’API reste une session expirée (session supprimée)', async () => {
    fetchMock.mockResolvedValue(upstream401('UNAUTHENTICATED'));
    const res = await post('blacklistMedia', { qs: QS }).send();
    expect(await problem(res)).toMatchObject({ status: 401, code: 'SESSION_EXPIRED' });
    expect(await getSessionStore().get(sid)).toBeUndefined();
  });

  it('un 401 sans corps lisible reste une session expirée', async () => {
    fetchMock.mockResolvedValue(new Response('pas du json', { status: 401 }));
    const res = await post('blacklistMedia', { qs: QS }).send();
    expect((await problem(res)).code).toBe('SESSION_EXPIRED');
  });

  it('une lecture : un 401 REAUTH_REQUIRED de l’API n’est pas traité comme une réauthentification', async () => {
    fetchMock.mockResolvedValue(upstream401('REAUTH_REQUIRED'));
    const get = await GET(
      new NextRequest(`${ORIGIN}/api/bff/getStaffProfile`, {
        headers: { cookie: `${SESSION_COOKIE}=${sid}` },
      }),
      ctx('getStaffProfile'),
    );
    expect((await problem(get)).code).toBe('SESSION_EXPIRED');
  });
});

describe('plafonds de corps par opération (décision du porteur, 09/12/2026)', () => {
  const MAX_JOURNAL_BYTES = 256 * 1024;
  const pad = (n: number) => JSON.stringify({ note: 'x'.repeat(n - 11) });

  it('seules importDeviceJournal (256 Kio) et la photo du personnel (3 Mio) ont un plafond propre', () => {
    const own = Object.entries(BFF_OPERATIONS)
      .filter(([, op]) => (op as BffOperation).maxBodyBytes !== undefined)
      .map(([name, op]) => [name, (op as BffOperation).maxBodyBytes]);
    expect(own).toEqual([
      ['importDeviceJournal', MAX_JOURNAL_BYTES],
      ['putMyStaffProfilePhoto', 3_145_728],
    ]);
  });

  it('importDeviceJournal : 256 Kio accepté, 256 Kio + 1 refusé sans appel', async () => {
    const qs = `?device_id=${ID}`;
    expect(
      (await post('importDeviceJournal', { qs, body: pad(MAX_JOURNAL_BYTES) }).send()).status,
    ).toBe(200);
    fetchMock.mockClear();
    const res = await post('importDeviceJournal', { qs, body: pad(MAX_JOURNAL_BYTES + 1) }).send();
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('une autre opération JSON refuse 16 Kio + 1 (le plafond relevé ne s’étend pas)', async () => {
    const res = await post('blacklistMedia', { qs: QS, body: pad(MAX_BODY_BYTES + 1) }).send();
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
