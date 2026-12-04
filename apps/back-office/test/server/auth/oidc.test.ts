import * as oidc from 'openid-client';

jest.mock('openid-client', () => ({ discovery: jest.fn(), allowInsecureRequests: jest.fn() }));

import {
  getOidcConfiguration,
  resetOidcConfigurationForTests,
  shouldAllowInsecureRequests,
} from '@/server/auth/oidc';

const m = oidc as jest.Mocked<typeof oidc>;
const base = {
  publicUrl: 'https://bo.example',
  apiBaseUrl: 'https://api.example/v1',
  oidcClientId: 'c',
  oidcClientSecret: 's',
  sessionIdleMinutes: 30,
  sessionStore: 'memory' as const,
  sessionKeys: [],
  trustedProxyHops: 0,
};

beforeEach(() => {
  resetOidcConfigurationForTests();
  jest.clearAllMocks();
  m.discovery.mockResolvedValue({} as never);
});

describe('client OIDC', () => {
  it('allowInsecureRequests : seulement hors production avec un émetteur http', () => {
    expect(
      shouldAllowInsecureRequests({ env: 'development', oidcIssuer: 'http://localhost:8180/r' }),
    ).toBe(true);
    expect(
      shouldAllowInsecureRequests({ env: 'development', oidcIssuer: 'https://idp.example/r' }),
    ).toBe(false);
    expect(
      shouldAllowInsecureRequests({ env: 'production', oidcIssuer: 'http://idp.example/r' }),
    ).toBe(false);
  });

  it('développement http : la découverte reçoit allowInsecureRequests', async () => {
    await getOidcConfiguration({
      ...base,
      env: 'development',
      oidcIssuer: 'http://localhost:8180/r',
    });
    const options = m.discovery.mock.calls[0]?.[4];
    expect(options?.execute).toEqual([oidc.allowInsecureRequests]);
    expect(options?.timeout).toBe(5);
  });

  it('production, même avec un émetteur http (garde de config contournée) : jamais allowInsecureRequests', async () => {
    await getOidcConfiguration({ ...base, env: 'production', oidcIssuer: 'http://idp.example/r' });
    expect(m.discovery.mock.calls[0]?.[4]?.execute).toBeUndefined();
  });

  it('mémorise la découverte ; réinitialise sur échec avec IdpUnavailableError', async () => {
    const cfg = { ...base, env: 'development' as const, oidcIssuer: 'https://idp.example/r' };
    await getOidcConfiguration(cfg);
    await getOidcConfiguration(cfg);
    expect(m.discovery).toHaveBeenCalledTimes(1);
    resetOidcConfigurationForTests();
    m.discovery.mockRejectedValueOnce(new Error('down'));
    await expect(getOidcConfiguration(cfg)).rejects.toMatchObject({ name: 'IdpUnavailableError' });
    await expect(getOidcConfiguration(cfg)).resolves.toBeDefined();
  });
});
