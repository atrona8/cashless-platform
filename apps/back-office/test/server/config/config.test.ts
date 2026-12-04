import {
  ConfigError,
  DEMO_CLIENT_SECRET,
  SESSION_ABSOLUTE_HOURS,
  loadBoConfig,
} from '@/server/config';

const prodSecret = 'p'.repeat(40);
const b64 = (n: number, fill = 1) => Buffer.alloc(n, fill).toString('base64');
const dbUrl = 'postgres://cashless_bo_app:motdepasse-secret@db.cashless.example:5432/cashless_bo';
const dev = {
  BO_ENV: 'development',
  BO_PUBLIC_URL: 'http://localhost:3100',
  BO_API_BASE_URL: 'http://localhost:3000/v1',
  BO_OIDC_ISSUER: 'http://localhost:8180/realms/cashless',
  BO_OIDC_CLIENT_ID: 'cashless-back-office',
  BO_OIDC_CLIENT_SECRET: DEMO_CLIENT_SECRET,
  BO_SESSION_DATABASE_URL: 'postgres://cashless_bo_app:x@127.0.0.1:5433/cashless_bo',
  BO_SESSION_KEYS: `k0:${b64(32, 9)}`,
};
const prod = {
  BO_ENV: 'production',
  BO_PUBLIC_URL: 'https://bo.cashless.example',
  BO_API_BASE_URL: 'https://api.cashless.example/v1',
  BO_OIDC_ISSUER: 'https://id.cashless.example/realms/cashless',
  BO_OIDC_CLIENT_ID: 'cashless-back-office',
  BO_OIDC_CLIENT_SECRET: prodSecret,
  BO_SESSION_DATABASE_URL: dbUrl,
  BO_SESSION_KEYS: `k1:${b64(32, 3)}`,
  BO_TRUSTED_PROXY_HOPS: '1',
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

  describe('sessions : magasin, clés, durée (WP01)', () => {
    it('défauts et valeurs lues', () => {
      const c = load(dev);
      expect(c.sessionStore).toBe('pg');
      expect(c.sessionDatabaseUrl).toContain('postgres://');
      expect(c.sessionKeys).toHaveLength(1);
      expect(c.sessionKeys[0]?.key).toHaveLength(32);
      expect(c.trustedProxyHops).toBe(0);
      expect(SESSION_ABSOLUTE_HOURS).toBe(12);
    });

    it('la première clé chiffre, plusieurs clés acceptées', () => {
      const c = load({ ...prod, BO_SESSION_KEYS: `k2:${b64(32, 2)},k1:${b64(32, 3)}` });
      expect(c.sessionKeys.map((k) => k.id)).toEqual(['k2', 'k1']);
    });

    it('la durée absolue et le délai de réauthentification ne sont pas configurables', () => {
      const c = load({
        ...prod,
        BO_SESSION_ABSOLUTE_HOURS: '99',
        BO_REAUTH_MAX_AGE_SECONDS: '9999',
      });
      expect(JSON.stringify(c)).not.toContain('9999');
      expect(Object.keys(c)).not.toEqual(expect.arrayContaining(['sessionAbsoluteHours']));
    });

    it('memory admis hors production sans base ni clé, refusé en production', () => {
      const memory = { BO_SESSION_STORE: 'memory' };
      const noDb = { ...dev, ...memory, BO_SESSION_DATABASE_URL: '', BO_SESSION_KEYS: '' };
      expect(load(noDb).sessionStore).toBe('memory');
      expect(() => load({ ...prod, ...memory })).toThrow(/BO_SESSION_STORE=memory.*production/);
    });

    it.each<[string, Record<string, string>, RegExp]>([
      ['BO_SESSION_STORE inconnu', { BO_SESSION_STORE: 'redis' }, /BO_SESSION_STORE/],
      ['sans URL de base', { BO_SESSION_DATABASE_URL: '' }, /absente.*BO_SESSION_DATABASE_URL/],
      ['URL en http', { BO_SESSION_DATABASE_URL: 'http://db.cashless.example/x' }, /postgres/],
      ['sans clé', { BO_SESSION_KEYS: '' }, /BO_SESSION_KEYS/],
      ['clé de 31 octets', { BO_SESSION_KEYS: `k1:${b64(31)}` }, /32 octets/],
      ['clé de 16 octets', { BO_SESSION_KEYS: `k1:${b64(16)}` }, /32 octets/],
      ['format invalide', { BO_SESSION_KEYS: 'pasdedeuxpoints' }, /format/],
      ['identifiant vide', { BO_SESSION_KEYS: `:${b64(32)}` }, /format/],
      ['identifiants en double', { BO_SESSION_KEYS: `k1:${b64(32)},k1:${b64(32, 2)}` }, /double/],
      ['hops 6', { BO_TRUSTED_PROXY_HOPS: '6' }, /BO_TRUSTED_PROXY_HOPS/],
      ['hops -1', { BO_TRUSTED_PROXY_HOPS: '-1' }, /BO_TRUSTED_PROXY_HOPS/],
      ['hops 1.5', { BO_TRUSTED_PROXY_HOPS: '1.5' }, /BO_TRUSTED_PROXY_HOPS/],
    ])('refuse : %s', (_n, override, message) => {
      expect(() => load({ ...prod, ...override })).toThrow(message);
      expect(() => load({ ...dev, ...override })).toThrow(message);
    });

    it('production : clé de démonstration k0 refusée (admise en développement)', () => {
      const k0 = { BO_SESSION_KEYS: `k0:${b64(32, 9)}` };
      expect(() => load({ ...prod, ...k0 })).toThrow(/démonstration/);
      expect(() => load({ ...prod, BO_SESSION_KEYS: `k1:${b64(32)},k0:${b64(32, 9)}` })).toThrow(
        /démonstration/,
      );
      expect(load({ ...dev, ...k0 }).env).toBe('development');
    });

    it('hops 1 à 5 acceptés en production, 0 à 5 hors production', () => {
      for (const h of ['1', '3', '5']) {
        expect(load({ ...prod, BO_TRUSTED_PROXY_HOPS: h }).trustedProxyHops).toBe(Number(h));
      }
      for (const h of ['0', '3', '5']) {
        expect(load({ ...dev, BO_TRUSTED_PROXY_HOPS: h }).trustedProxyHops).toBe(Number(h));
      }
      expect(load(dev).trustedProxyHops).toBe(0);
    });

    it('production : BO_TRUSTED_PROXY_HOPS absent, vide ou 0 refusé (proxy de tête obligatoire)', () => {
      const noHops: Record<string, string> = { ...prod };
      delete noHops.BO_TRUSTED_PROXY_HOPS;
      expect(() => load(noHops)).toThrow(/BO_TRUSTED_PROXY_HOPS.*au moins 1/);
      expect(() => load({ ...prod, BO_TRUSTED_PROXY_HOPS: '' })).toThrow(/au moins 1/);
      expect(() => load({ ...prod, BO_TRUSTED_PROXY_HOPS: '0' })).toThrow(/au moins 1/);
    });

    it("aucun message d'erreur ne contient clé ni mot de passe de base", () => {
      const secretKey = b64(31, 5);
      const overrides: Array<Record<string, string>> = [
        { BO_SESSION_KEYS: `k1:${secretKey}` },
        { BO_SESSION_DATABASE_URL: 'http://u:motdepasse-secret@x/y' },
        { BO_SESSION_STORE: 'memory' },
        { BO_SESSION_KEYS: `k0:${b64(32, 9)}` },
      ];
      for (const override of overrides) {
        try {
          load({ ...prod, ...override });
        } catch (e) {
          const msg = (e as Error).message;
          expect(msg).not.toContain(secretKey);
          expect(msg).not.toContain('motdepasse-secret');
          expect(msg).not.toContain(b64(32, 9));
        }
      }
    });
  });
});
