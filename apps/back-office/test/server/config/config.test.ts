import { ConfigError, DEMO_CLIENT_SECRET, loadBoConfig } from '@/server/config';

const prodSecret = 'p'.repeat(40);
const dev = {
  BO_ENV: 'development',
  BO_PUBLIC_URL: 'http://localhost:3100',
  BO_API_BASE_URL: 'http://localhost:3000/v1',
  BO_OIDC_ISSUER: 'http://localhost:8180/realms/cashless',
  BO_OIDC_CLIENT_ID: 'cashless-back-office',
  BO_OIDC_CLIENT_SECRET: DEMO_CLIENT_SECRET,
};
const prod = {
  BO_ENV: 'production',
  BO_PUBLIC_URL: 'https://bo.cashless.example',
  BO_API_BASE_URL: 'https://api.cashless.example/v1',
  BO_OIDC_ISSUER: 'https://id.cashless.example/realms/cashless',
  BO_OIDC_CLIENT_ID: 'cashless-back-office',
  BO_OIDC_CLIENT_SECRET: prodSecret,
};
const load = (e: Record<string, string>) => loadBoConfig(e as NodeJS.ProcessEnv);

describe('configuration du back-office', () => {
  it('accepte la configuration de développement (http, localhost, secret de démo)', () => {
    const c = load(dev);
    expect(c.env).toBe('development');
    expect(c.sessionIdleMinutes).toBe(30);
    expect(c.apiBaseUrl).toBe('http://localhost:3000/v1');
  });

  it('accepte une configuration de production correcte', () => {
    expect(load(prod).env).toBe('production');
  });

  it.each([
    'BO_ENV',
    'BO_PUBLIC_URL',
    'BO_API_BASE_URL',
    'BO_OIDC_ISSUER',
    'BO_OIDC_CLIENT_ID',
    'BO_OIDC_CLIENT_SECRET',
  ])('refuse %s absente en nommant la variable, jamais sa valeur', (name) => {
    const e: Record<string, string> = { ...dev };
    delete e[name];
    expect(() => load(e)).toThrow(ConfigError);
    expect(() => load(e)).toThrow(name);
  });

  it('refuse un BO_ENV hors liste', () => {
    expect(() => load({ ...dev, BO_ENV: 'staging' })).toThrow(/BO_ENV/);
  });

  it('refuse une URL invalide', () => {
    expect(() => load({ ...dev, BO_PUBLIC_URL: 'pas une url' })).toThrow(/BO_PUBLIC_URL/);
  });

  it.each(['4', '241', 'abc', '30.5'])('refuse BO_SESSION_IDLE_MINUTES=%s', (v) => {
    expect(() => load({ ...dev, BO_SESSION_IDLE_MINUTES: v })).toThrow(/BO_SESSION_IDLE_MINUTES/);
  });

  it.each(['5', '240'])('accepte BO_SESSION_IDLE_MINUTES=%s', (v) => {
    expect(load({ ...dev, BO_SESSION_IDLE_MINUTES: v }).sessionIdleMinutes).toBe(Number(v));
  });

  describe('règles de production (C-003, R-08) : acceptées en développement, refusées en production', () => {
    const cases: Array<[string, Record<string, string>, RegExp]> = [
      [
        'émetteur en http',
        { BO_OIDC_ISSUER: 'http://id.cashless.example/realms/c' },
        /BO_OIDC_ISSUER/,
      ],
      ['API en http', { BO_API_BASE_URL: 'http://api.cashless.example/v1' }, /BO_API_BASE_URL/],
      ['URL publique en http', { BO_PUBLIC_URL: 'http://bo.cashless.example' }, /BO_PUBLIC_URL/],
      ['émetteur localhost', { BO_OIDC_ISSUER: 'https://localhost/realms/c' }, /BO_OIDC_ISSUER/],
      ['émetteur 127.0.0.1', { BO_OIDC_ISSUER: 'https://127.0.0.1/realms/c' }, /BO_OIDC_ISSUER/],
      ['émetteur ::1', { BO_OIDC_ISSUER: 'https://[::1]/realms/c' }, /BO_OIDC_ISSUER/],
      ['émetteur .test', { BO_OIDC_ISSUER: 'https://idp.test/realms/c' }, /BO_OIDC_ISSUER/],
      ['émetteur .local', { BO_OIDC_ISSUER: 'https://idp.local/realms/c' }, /BO_OIDC_ISSUER/],
      [
        'émetteur localhost avec point final',
        { BO_OIDC_ISSUER: 'https://localhost./realms/c' },
        /BO_OIDC_ISSUER/,
      ],
      [
        'émetteur .test avec point final',
        { BO_OIDC_ISSUER: 'https://kc.test./realms/c' },
        /BO_OIDC_ISSUER/,
      ],
      ['émetteur 127.0.0.2', { BO_OIDC_ISSUER: 'https://127.0.0.2/realms/c' }, /BO_OIDC_ISSUER/],
      [
        'émetteur 127.255.255.254',
        { BO_OIDC_ISSUER: 'https://127.255.255.254/realms/c' },
        /BO_OIDC_ISSUER/,
      ],
      ['émetteur 0.0.0.0', { BO_OIDC_ISSUER: 'https://0.0.0.0/realms/c' }, /BO_OIDC_ISSUER/],
      ['émetteur [::]', { BO_OIDC_ISSUER: 'https://[::]/realms/c' }, /BO_OIDC_ISSUER/],
      [
        'émetteur [::ffff:7f00:1]',
        { BO_OIDC_ISSUER: 'https://[::ffff:7f00:1]/realms/c' },
        /BO_OIDC_ISSUER/,
      ],
      [
        'émetteur [::ffff:127.0.0.1]',
        { BO_OIDC_ISSUER: 'https://[::ffff:127.0.0.1]/realms/c' },
        /BO_OIDC_ISSUER/,
      ],
      [
        'émetteur [::ffff:0:0]',
        { BO_OIDC_ISSUER: 'https://[::ffff:0:0]/realms/c' },
        /BO_OIDC_ISSUER/,
      ],
      [
        'émetteur sous-domaine .localhost',
        { BO_OIDC_ISSUER: 'https://a.localhost/realms/c' },
        /BO_OIDC_ISSUER/,
      ],
      ['URL publique localhost', { BO_PUBLIC_URL: 'https://localhost' }, /BO_PUBLIC_URL/],
      ['API 127.0.0.2', { BO_API_BASE_URL: 'https://127.0.0.2/v1' }, /BO_API_BASE_URL/],
      ['API localhost', { BO_API_BASE_URL: 'https://localhost/v1' }, /BO_API_BASE_URL/],
      ['API .test', { BO_API_BASE_URL: 'https://api.test/v1' }, /BO_API_BASE_URL/],
      ['variable BO_TEST_*', { BO_TEST_X: '1' }, /BO_TEST_X/],
      ['secret trop court', { BO_OIDC_CLIENT_SECRET: 'court' }, /BO_OIDC_CLIENT_SECRET/],
      ['secret de démo', { BO_OIDC_CLIENT_SECRET: DEMO_CLIENT_SECRET }, /BO_OIDC_CLIENT_SECRET/],
    ];
    it.each(cases)('%s', (_name, override, message) => {
      expect(() => load({ ...prod, ...override })).toThrow(ConfigError);
      expect(() => load({ ...prod, ...override })).toThrow(message);
      // Hors production, les mêmes valeurs (sauf contrôles de forme) sont tolérées.
      expect(() => load({ ...dev, ...override })).not.toThrow();
    });

    it("n'écrit jamais la valeur du secret dans le message", () => {
      try {
        load({ ...prod, BO_OIDC_CLIENT_SECRET: 'court' });
      } catch (e) {
        expect((e as Error).message).not.toContain('court');
      }
    });
  });
});
