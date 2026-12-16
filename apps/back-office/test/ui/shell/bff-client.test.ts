import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import {
  ApiFailure,
  bffDownloadHref,
  bffGet,
  bffHttp,
  bffPost,
  navigation,
  resetLoginRedirectForTests,
} from '@/lib/api/bff-client';

let seen: InternalAxiosRequestConfig | undefined;

function answer(status: number, data: unknown, headers: Record<string, string> = {}) {
  const adapter: AxiosAdapter = async (config) => {
    seen = config;
    const response = { data, status, statusText: '', headers, config, request: {} };
    if (status >= 200 && status < 300) return response;
    throw new AxiosError('http', 'ERR_BAD_REQUEST', config, {}, response);
  };
  bffHttp.defaults.adapter = adapter;
}

beforeEach(() => {
  seen = undefined;
  resetLoginRedirectForTests();
  window.history.pushState({}, '', '/fr/events?page=2');
});

describe('bff-client', () => {
  it('GET : paramètres undefined retirés, en-têtes du relais, langue lue du chemin', async () => {
    answer(200, { ok: true });
    await expect(bffGet('listEvents', { operator_id: 'o1', cursor: undefined })).resolves.toEqual({
      ok: true,
    });
    expect(seen?.url).toBe('/listEvents');
    expect(seen?.params).toEqual({ operator_id: 'o1' });
    expect(seen?.withCredentials).toBe(true);
    expect(seen?.baseURL).toBe('/api/bff');
    expect(seen?.headers.get('X-Requested-With')).toBe('bo');
    expect(seen?.headers.get('Accept-Language')).toBe('fr');
  });

  it('POST : corps JSON, paramètres en requête, Idempotency-Key', async () => {
    window.history.pushState({}, '', '/en/anomalies');
    answer(200, {});
    await bffPost(
      'classifyAnomaly',
      { anomaly_id: 'a1' },
      { reason: 'x' },
      { idempotencyKey: 'k1' },
    );
    expect(seen?.method).toBe('post');
    expect(seen?.params).toEqual({ anomaly_id: 'a1' });
    expect(JSON.parse(String(seen?.data))).toEqual({ reason: 'x' });
    expect(seen?.headers.get('Idempotency-Key')).toBe('k1');
    expect(seen?.headers.get('Accept-Language')).toBe('en');
  });

  it('erreur problem+json : code, reason, detail, errors[], Retry-After', async () => {
    answer(
      429,
      {
        code: 'RATE_LIMITED',
        reason: 'R',
        detail: 'd',
        errors: [{ pointer: '/phone', message: 'm' }, { nope: 1 }],
      },
      { 'retry-after': '7' },
    );
    const err = await bffGet('searchMedia', {}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiFailure);
    expect(err).toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
      reason: 'R',
      detail: 'd',
      retryAfterSeconds: 7,
      fieldErrors: [{ pointer: '/phone', message: 'm' }],
    });
  });

  it('corps illisible : UNKNOWN', async () => {
    answer(500, '<html>');
    await expect(bffGet('listEvents')).rejects.toMatchObject({ status: 500, code: 'UNKNOWN' });
  });

  it('erreur réseau : status 0, NETWORK_ERROR', async () => {
    bffHttp.defaults.adapter = async () => {
      throw new Error('réseau');
    };
    await expect(bffGet('listEvents')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });

  it('401 SESSION_EXPIRED : redirection vers la connexion avec returnTo, promesse jamais résolue', async () => {
    const assign = jest.spyOn(navigation, 'assign').mockImplementation(() => undefined);
    answer(401, { code: 'SESSION_EXPIRED' });
    let settled = false;
    void bffGet('listEvents').then(
      () => (settled = true),
      () => (settled = true),
    );
    await new Promise((r) => setTimeout(r, 20));
    expect(assign).toHaveBeenCalledWith(
      `/fr/session-expired?returnTo=${encodeURIComponent('/fr/events?page=2')}`,
    );
    expect(settled).toBe(false);
    assign.mockRestore();
  });

  it('401 SESSION_EXPIRED sur plusieurs appels simultanés : un seul renvoi vers la connexion', async () => {
    const assign = jest.spyOn(navigation, 'assign').mockImplementation(() => undefined);
    answer(401, { code: 'SESSION_EXPIRED' });
    void bffGet('listEvents');
    void bffGet('listEvents');
    void bffPost('listEvents', {}, {});
    await new Promise((r) => setTimeout(r, 20));
    expect(assign).toHaveBeenCalledTimes(1);
    assign.mockRestore();
  });

  it('page restaurée du cache après un renvoi : un nouveau renvoi est possible', async () => {
    const assign = jest.spyOn(navigation, 'assign').mockImplementation(() => undefined);
    answer(401, { code: 'SESSION_EXPIRED' });
    void bffGet('listEvents');
    await new Promise((r) => setTimeout(r, 20));
    const restored = new Event('pageshow') as Event & { persisted: boolean };
    Object.defineProperty(restored, 'persisted', { value: true });
    window.dispatchEvent(restored);
    void bffGet('listEvents');
    await new Promise((r) => setTimeout(r, 20));
    expect(assign).toHaveBeenCalledTimes(2);
    assign.mockRestore();
  });

  it('bffDownloadHref : lien GET relatif vers le relais', () => {
    expect(bffDownloadHref('exportAccounting', { operator_id: 'o', format: 'csv' })).toBe(
      '/api/bff/exportAccounting?operator_id=o&format=csv',
    );
  });
});
