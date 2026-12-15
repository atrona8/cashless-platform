// Variables du royaume des terminaux (mission E, WP06, interfaces.md §6) : une assertion de refus par variable en
// production, acceptation hors production.
import { loadConfig, TEST_VENDOR_CODE_HMAC_KEY } from '../../src/config/config';
import { DEVICE_PRODUCTION } from '../support/tls';

const PRODUCTION: Record<string, string> = {
  NODE_ENV: 'production',
  DATABASE_URL_APP: 'postgres://cashless_app:secret@db.internal:5432/cashless',
  DATABASE_URL_PLATFORM: 'postgres://cashless_platform:secret@db.internal:5432/cashless',
  OIDC_ISSUER: 'https://id.cashless.example/realms/cashless',
  OIDC_AUDIENCE: 'cashless-api',
  OIDC_APPROVAL_AUDIENCE: 'cashless-approval',
  OIDC_JWKS_URI: 'https://id.cashless.example/realms/cashless/protocol/openid-connect/certs',
  CLAIM_CODE_HMAC_KEY: 'ab'.repeat(32),
  TAG_WRAPPING_KEY_REF: 'arn:aws:kms:eu-west-3:1:key/wrap',
  CLAIM_CODE_DOMAIN: 'pay.example.org',
  TRUST_PROXY_HOPS: '1',
  ...DEVICE_PRODUCTION,
};
const LOCAL = { NODE_ENV: 'test' };
const without = (name: string): Record<string, string> => {
  const { [name]: _omitted, ...rest } = PRODUCTION;
  return rest;
};

describe('configuration du royaume des terminaux : production', () => {
  it('réglages complets acceptés, valeurs exposées', () => {
    const config = loadConfig(PRODUCTION);
    const t = config.terminalIdentity!;
    expect(t.mode).toBe('real');
    expect(t.issuer).toBe('https://id.cashless.example/realms/cashless-terminal');
    expect(t.realm).toBe('cashless-terminal');
    expect(t.baseUrl).toBe('https://id.cashless.example');
    expect(t.sessionAudience).toBe('cashless-api');
    expect(t.session.clientId).toBe('cashless-terminal-session');
    expect(config.staffSessionRetentionHours).toBe(36);
    expect(config.approvalGrantRetentionHours).toBe(24);
    expect(config.vendorCodeHmacKey!.length).toBe(32);
  });

  it('TERMINAL_IDENTITY_MODE : absente ou fake refusée', () => {
    expect(() => loadConfig(without('TERMINAL_IDENTITY_MODE'))).toThrow(
      /TERMINAL_IDENTITY_MODE manquant/,
    );
    expect(() => loadConfig({ ...PRODUCTION, TERMINAL_IDENTITY_MODE: 'fake' })).toThrow(
      /TERMINAL_IDENTITY_MODE : « fake » refusé en production/,
    );
    expect(() => loadConfig({ ...PRODUCTION, TERMINAL_IDENTITY_MODE: 'autre' })).toThrow(
      /TERMINAL_IDENTITY_MODE/,
    );
  });

  it.each(['OIDC_TERMINAL_ISSUER', 'OIDC_TERMINAL_JWKS_URI', 'TERMINAL_IDP_BASE'])(
    '%s : absente, non https refusée',
    (name) => {
      expect(() => loadConfig(without(name))).toThrow(new RegExp(`${name} manquant`));
      expect(() => loadConfig({ ...PRODUCTION, [name]: '' })).toThrow(
        new RegExp(`${name} manquant`),
      );
      expect(() => loadConfig({ ...PRODUCTION, [name]: 'http://id.cashless.example/x' })).toThrow(
        new RegExp(`${name} : https attendu`),
      );
      expect(() => loadConfig({ ...PRODUCTION, [name]: 'http://127.0.0.1:8190/x' })).toThrow(
        new RegExp(`${name} : https attendu`),
      );
    },
  );

  it('émetteur et clés égaux à ceux du royaume cashless : refusés', () => {
    expect(() =>
      loadConfig({ ...PRODUCTION, OIDC_TERMINAL_ISSUER: PRODUCTION.OIDC_ISSUER! }),
    ).toThrow(/OIDC_TERMINAL_ISSUER : doit différer de OIDC_ISSUER/);
    expect(() =>
      loadConfig({ ...PRODUCTION, OIDC_TERMINAL_JWKS_URI: `${PRODUCTION.OIDC_JWKS_URI}/` }),
    ).toThrow(/OIDC_TERMINAL_JWKS_URI : doit différer de OIDC_JWKS_URI/);
  });

  it('OIDC_TERMINAL_SESSION_AUDIENCE : vide refusée (défaut cashless-api)', () => {
    expect(() => loadConfig({ ...PRODUCTION, OIDC_TERMINAL_SESSION_AUDIENCE: ' ' })).toThrow(
      /OIDC_TERMINAL_SESSION_AUDIENCE/,
    );
    const { OIDC_TERMINAL_SESSION_AUDIENCE: _a, ...rest } = PRODUCTION;
    expect(loadConfig(rest).terminalIdentity!.sessionAudience).toBe('cashless-api');
  });

  it.each(['SESSION', 'APPROVAL', 'ADMIN'])(
    'client %s : identifiant et secret obligatoires, secret de 32 caractères au moins',
    (kind) => {
      const id = `TERMINAL_${kind}_CLIENT_ID`;
      const secret = `TERMINAL_${kind}_CLIENT_SECRET`;
      expect(() => loadConfig(without(id))).toThrow(new RegExp(`${id} manquant`));
      expect(() => loadConfig(without(secret))).toThrow(new RegExp(`${secret} manquant`));
      expect(() => loadConfig({ ...PRODUCTION, [secret]: 'trop-court' })).toThrow(
        new RegExp(`${secret} : 32 caractères au moins`),
      );
      expect(() => loadConfig({ ...PRODUCTION, [secret]: 'x'.repeat(31) })).toThrow(
        /32 caractères/,
      );
      expect(loadConfig({ ...PRODUCTION, [secret]: 'x'.repeat(32) })).toBeDefined();
    },
  );

  it('un secret égal à un autre secret du processus, ou à un autre client du royaume : refusé', () => {
    const shared = 'partage-entre-deux-secrets-0123456789-abcd';
    expect(() =>
      loadConfig({
        ...PRODUCTION,
        IDENTITY_ADMIN_CLIENT_SECRET: shared,
        TERMINAL_ADMIN_CLIENT_SECRET: shared,
      }),
    ).toThrow(/TERMINAL_ADMIN_CLIENT_SECRET : doit différer de IDENTITY_ADMIN_CLIENT_SECRET/);
    expect(() =>
      loadConfig({
        ...PRODUCTION,
        TERMINAL_SESSION_CLIENT_SECRET: shared,
        TERMINAL_APPROVAL_CLIENT_SECRET: shared,
      }),
    ).toThrow(/doit différer de TERMINAL_/);
    expect(() =>
      loadConfig({
        ...PRODUCTION,
        WHATSAPP_APP_SECRET: PRODUCTION.TERMINAL_SESSION_CLIENT_SECRET!,
      }),
    ).toThrow(/TERMINAL_SESSION_CLIENT_SECRET : doit différer de WHATSAPP_APP_SECRET/);
  });

  it('VENDOR_CODE_HMAC_KEY : absente, courte, de test, ou égale à un autre secret HMAC refusée', () => {
    expect(() => loadConfig(without('VENDOR_CODE_HMAC_KEY'))).toThrow(
      /VENDOR_CODE_HMAC_KEY manquant/,
    );
    expect(() => loadConfig({ ...PRODUCTION, VENDOR_CODE_HMAC_KEY: 'ab'.repeat(8) })).toThrow(
      /VENDOR_CODE_HMAC_KEY : 32 octets au moins/,
    );
    expect(() =>
      loadConfig({
        ...PRODUCTION,
        VENDOR_CODE_HMAC_KEY: TEST_VENDOR_CODE_HMAC_KEY.toString('hex'),
      }),
    ).toThrow(/VENDOR_CODE_HMAC_KEY : secret de test refusé en production/);
    expect(() =>
      loadConfig({ ...PRODUCTION, VENDOR_CODE_HMAC_KEY: PRODUCTION.CLAIM_CODE_HMAC_KEY! }),
    ).toThrow(/VENDOR_CODE_HMAC_KEY : doit différer de CLAIM_CODE_HMAC_KEY/);
    expect(() =>
      loadConfig({
        ...PRODUCTION,
        CASHIER_CODE_HMAC_KEY: PRODUCTION.VENDOR_CODE_HMAC_KEY!,
      }),
    ).toThrow(/VENDOR_CODE_HMAC_KEY : doit différer de CASHIER_CODE_HMAC_KEY/);
  });

  it('STAFF_SESSION_RETENTION_HOURS : moins de 12 refusée (la session dure 12 h)', () => {
    expect(() => loadConfig({ ...PRODUCTION, STAFF_SESSION_RETENTION_HOURS: '11' })).toThrow(
      /STAFF_SESSION_RETENTION_HOURS : entier de 12/,
    );
    expect(loadConfig({ ...PRODUCTION, STAFF_SESSION_RETENTION_HOURS: '12' })).toBeDefined();
    expect(() => loadConfig({ ...PRODUCTION, STAFF_SESSION_RETENTION_HOURS: 'x' })).toThrow();
  });

  it('APPROVAL_GRANT_RETENTION_HOURS : moins de 1 refusée', () => {
    expect(() => loadConfig({ ...PRODUCTION, APPROVAL_GRANT_RETENTION_HOURS: '0' })).toThrow(
      /APPROVAL_GRANT_RETENTION_HOURS : entier de 1/,
    );
    expect(loadConfig({ ...PRODUCTION, APPROVAL_GRANT_RETENTION_HOURS: '1' })).toBeDefined();
  });

  it('les secrets sont enveloppés : jamais affichés par la configuration', () => {
    const text = JSON.stringify(loadConfig(PRODUCTION).terminalIdentity);
    for (const name of ['SESSION', 'APPROVAL', 'ADMIN'])
      expect(text).not.toContain(PRODUCTION[`TERMINAL_${name}_CLIENT_SECRET`]);
  });
});

describe('configuration du royaume des terminaux : hors production', () => {
  it('défauts : faux, aucun secret, clé de test, rétentions 36 h et 24 h', () => {
    const config = loadConfig(LOCAL);
    expect(config.terminalIdentity).toMatchObject({
      mode: 'fake',
      sessionAudience: 'cashless-api',
      session: { clientId: null, clientSecret: null },
      admin: { clientId: null, clientSecret: null },
    });
    expect(config.vendorCodeHmacKey!.equals(TEST_VENDOR_CODE_HMAC_KEY)).toBe(true);
    expect(config.staffSessionRetentionHours).toBe(36);
    expect(config.approvalGrantRetentionHours).toBe(24);
  });

  it('réglages locaux acceptés : http local, secrets courts, rétentions courtes, mode real', () => {
    const config = loadConfig({
      ...LOCAL,
      TERMINAL_IDENTITY_MODE: 'real',
      OIDC_TERMINAL_ISSUER: 'http://127.0.0.1:8190/realms/cashless-terminal',
      TERMINAL_SESSION_CLIENT_ID: 'cashless-terminal-session',
      TERMINAL_SESSION_CLIENT_SECRET: 'court',
      STAFF_SESSION_RETENTION_HOURS: '2',
      APPROVAL_GRANT_RETENTION_HOURS: '1',
    });
    expect(config.terminalIdentity).toMatchObject({
      mode: 'real',
      baseUrl: 'http://127.0.0.1:8190',
      realm: 'cashless-terminal',
    });
    expect(config.staffSessionRetentionHours).toBe(2);
  });

  it('une valeur hors liste est refusée partout', () => {
    expect(() => loadConfig({ ...LOCAL, TERMINAL_IDENTITY_MODE: 'autre' })).toThrow(
      /TERMINAL_IDENTITY_MODE/,
    );
  });
});
