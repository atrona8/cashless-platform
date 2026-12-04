import { register } from '@/instrumentation';

const original = { ...process.env };
class Exit extends Error {}
let exit: jest.SpyInstance;
beforeEach(() => {
  exit = jest.spyOn(process, 'exit').mockImplementation(((code?: number) => {
    throw new Exit(`exit ${code}`);
  }) as never);
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  process.env = { ...original };
  jest.restoreAllMocks();
});

describe('démarrage du serveur (instrumentation)', () => {
  const prodWithTestIdp = {
    NEXT_RUNTIME: 'nodejs',
    BO_ENV: 'production',
    BO_PUBLIC_URL: 'https://bo.cashless.example',
    BO_API_BASE_URL: 'https://api.cashless.example/v1',
    BO_OIDC_ISSUER: 'http://localhost:8180/realms/cashless',
    BO_OIDC_CLIENT_ID: 'cashless-back-office',
    BO_OIDC_CLIENT_SECRET: 'p'.repeat(40),
    BO_SESSION_STORE: 'pg',
    BO_SESSION_DATABASE_URL: 'postgres://cashless_bo_app:x@db.cashless.example:5432/cashless_bo',
    BO_SESSION_KEYS: `k1:${Buffer.alloc(32, 7).toString('base64')}`,
    BO_TRUSTED_PROXY_HOPS: '1',
  };

  it('refuse de démarrer en production avec un émetteur de test', async () => {
    Object.assign(process.env, prodWithTestIdp);
    await expect(register()).rejects.toThrow(Exit);
    expect(exit).toHaveBeenCalledWith(1);
    expect(jest.mocked(console.error).mock.calls[0]?.[0]).toMatch(/BO_OIDC_ISSUER/);
  });

  it('refuse de démarrer en production avec une variable BO_TEST_*', async () => {
    Object.assign(process.env, prodWithTestIdp, {
      BO_OIDC_ISSUER: 'https://id.cashless.example/realms/cashless',
      BO_TEST_FAKE_IDP: '1',
    });
    await expect(register()).rejects.toThrow(Exit);
    expect(jest.mocked(console.error).mock.calls[0]?.[0]).toMatch(/BO_TEST_FAKE_IDP/);
  });

  it("n'évalue rien hors du runtime Node", async () => {
    Object.assign(process.env, prodWithTestIdp, { NEXT_RUNTIME: 'edge' });
    await expect(register()).resolves.toBeUndefined();
    expect(exit).not.toHaveBeenCalled();
  });
});
