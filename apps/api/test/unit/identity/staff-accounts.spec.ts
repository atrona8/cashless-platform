// Création des comptes du personnel sur le serveur d'identité (ADR-346 ; CLAUDE.md règles 2 et 3) : appels exacts au
// serveur Keycloak, BORNE des droits exercés (création, et suppression du seul compte créé : rien d'autre), aucun
// secret dans les journaux, aucun faux en production, l'adaptateur réel refusé tant que le service n'est pas essayé.
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import { DEVICE_PRODUCTION } from '../../support/tls';
import { loadConfig, type IdentityAdminSettings } from '../../../src/config/config';
import { PRODUCTION_ENABLED_SERVICES } from '../../../src/external-services/production-enabled';
import { EXTERNAL_SERVICES } from '../../../src/external-services/services';
import {
  createIdentityAccounts,
  FakeIdentityAccounts,
  generateTemporaryPassword,
  IDENTITY_ADMIN_SERVICE,
  IdentityAccountError,
  KeycloakIdentityAccounts,
  splitDisplayName,
  type IdentityAdminHttp,
} from '../../../src/identity/staff-accounts/identity-accounts';
import { parseStaffAccountCreate } from '../../../src/identity/users/users.dto';
import {
  assertNoFakeInProduction,
  FakeInProductionError,
  UntriedInProductionError,
} from '../../../src/kms/production-guard';
import { Secret } from '../../../src/psp/secret';

const SUBJECT = '0b8a3c5e-1d2f-4a6b-9c8d-7e6f5a4b3c2d';
const SECRET = 'secret-du-compte-de-service-0123456789';
const PASSWORD = 'Provisoire-1234!';

const settings = (over: Partial<IdentityAdminSettings> = {}): IdentityAdminSettings => ({
  baseUrl: 'https://id.cashless.example',
  realm: 'cashless',
  clientId: 'cashless-staff-admin',
  clientSecret: Secret.of(SECRET),
  httpTimeoutMs: 5000,
  ...over,
});

type Call = Parameters<IdentityAdminHttp>[0];
type Reply = Awaited<ReturnType<IdentityAdminHttp>>;

/** Serveur simulé : rend les réponses dans l'ordre (le jeton d'abord), garde les appels. */
function server(...replies: Array<Reply | Error>) {
  const calls: Call[] = [];
  const http: IdentityAdminHttp = (call) => {
    calls.push(call);
    const next = replies.shift();
    if (next === undefined) throw new Error('appel inattendu');
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  };
  return { calls, http };
}
const token = (expiresIn = 300): Reply => ({
  status: 200,
  headers: {},
  json: { access_token: 'jeton-admin', expires_in: expiresIn },
});
const created: Reply = {
  status: 201,
  headers: { location: `https://id.cashless.example/admin/realms/cashless/users/${SUBJECT}` },
  json: null,
};
const account = {
  login: 'awa@festival.test',
  email: 'awa@festival.test',
  displayName: 'Awa Ndiaye Diop',
  temporaryPassword: PASSWORD,
};

describe('client Keycloak des comptes du personnel', () => {
  it('jeton client_credentials puis POST users : compte activé, mot de passe provisoire, sujet lu dans Location', async () => {
    const { calls, http } = server(token(), created);
    const client = new KeycloakIdentityAccounts(settings(), http);
    await expect(client.create(account)).resolves.toEqual({ subject: SUBJECT });
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'POST https://id.cashless.example/realms/cashless/protocol/openid-connect/token',
      'POST https://id.cashless.example/admin/realms/cashless/users',
    ]);
    expect(new URLSearchParams(calls[0]!.data)).toEqual(
      new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: 'cashless-staff-admin',
        client_secret: SECRET,
      }),
    );
    expect(calls[1]!.headers.Authorization).toBe('Bearer jeton-admin');
    expect(JSON.parse(calls[1]!.data!)).toEqual({
      username: 'awa@festival.test',
      email: 'awa@festival.test',
      emailVerified: false,
      firstName: 'Awa',
      lastName: 'Ndiaye Diop',
      enabled: true,
      credentials: [{ type: 'password', value: PASSWORD, temporary: true }],
      requiredActions: ['UPDATE_PASSWORD'],
    });
  });

  it('téléphone seul : aucun e-mail envoyé ; le jeton est réutilisé jusqu’à 30 s de sa fin', async () => {
    let now = 1_000_000;
    const { calls, http } = server(token(300), created, created, token(300), created);
    const client = new KeycloakIdentityAccounts(settings(), http, () => now);
    await client.create({ ...account, login: '+221770000001', email: null });
    expect(JSON.parse(calls[1]!.data!)).not.toHaveProperty('email');
    now += 269_000;
    await client.create(account);
    now += 2_000;
    await client.create(account);
    expect(calls.filter((c) => c.url.endsWith('/token'))).toHaveLength(2);
  });

  it('409 = EXISTS, 400 = REJECTED, sans aucun autre appel', async () => {
    const conflict = server(token(), { status: 409, headers: {}, json: null });
    await expect(
      new KeycloakIdentityAccounts(settings(), conflict.http).create(account),
    ).rejects.toEqual(new IdentityAccountError('EXISTS'));
    expect(conflict.calls).toHaveLength(2);
    const bad = server(token(), { status: 400, headers: {}, json: null });
    await expect(
      new KeycloakIdentityAccounts(settings(), bad.http).create(account),
    ).rejects.toEqual(new IdentityAccountError('REJECTED'));
  });

  it('réseau coupé ou délai dépassé après l’envoi : UNAVAILABLE, JAMAIS de nouvel essai (le compte a pu être créé)', async () => {
    const { calls, http } = server(token(), new Error('timeout'));
    await expect(new KeycloakIdentityAccounts(settings(), http).create(account)).rejects.toEqual(
      new IdentityAccountError('UNAVAILABLE'),
    );
    expect(calls).toHaveLength(2);
  });

  it('401 : jeton renouvelé une seule fois ; 403 (droit retiré) et 5xx : UNAVAILABLE', async () => {
    const retried = server(token(), { status: 401, headers: {}, json: null }, token(), created);
    await expect(
      new KeycloakIdentityAccounts(settings(), retried.http).create(account),
    ).resolves.toEqual({ subject: SUBJECT });
    for (const status of [403, 500, 502]) {
      const { http } = server(token(), { status, headers: {}, json: null });
      await expect(new KeycloakIdentityAccounts(settings(), http).create(account)).rejects.toEqual(
        new IdentityAccountError('UNAVAILABLE'),
      );
    }
    const refused = server({ status: 401, headers: {}, json: { error: 'unauthorized_client' } });
    await expect(
      new KeycloakIdentityAccounts(settings(), refused.http).create(account),
    ).rejects.toEqual(new IdentityAccountError('UNAVAILABLE'));
  });

  it('201 sans Location exploitable : UNAVAILABLE ; réglages incomplets : aucun appel', async () => {
    const { http } = server(token(), { status: 201, headers: {}, json: null });
    await expect(new KeycloakIdentityAccounts(settings(), http).create(account)).rejects.toEqual(
      new IdentityAccountError('UNAVAILABLE'),
    );
    for (const missing of ['baseUrl', 'realm', 'clientId', 'clientSecret'] as const) {
      const none = server();
      await expect(
        new KeycloakIdentityAccounts(settings({ [missing]: null }), none.http).create(account),
      ).rejects.toEqual(new IdentityAccountError('UNAVAILABLE'));
      expect(none.calls).toHaveLength(0);
    }
  });

  it('compensation : DELETE du seul compte créé ; identifiant douteux = aucun appel ; ne lève jamais', async () => {
    const { calls, http } = server(token(), { status: 204, headers: {}, json: null });
    const client = new KeycloakIdentityAccounts(settings(), http);
    await expect(client.removeCreated(SUBJECT)).resolves.toBe(true);
    expect(`${calls[1]!.method} ${calls[1]!.url}`).toBe(
      `DELETE https://id.cashless.example/admin/realms/cashless/users/${SUBJECT}`,
    );
    const none = server();
    await expect(
      new KeycloakIdentityAccounts(settings(), none.http).removeCreated('../roles'),
    ).resolves.toBe(false);
    expect(none.calls).toHaveLength(0);
    const down = server(new Error('réseau'));
    await expect(
      new KeycloakIdentityAccounts(settings(), down.http).removeCreated(SUBJECT),
    ).resolves.toBe(false);
  });

  it('journaux : ni mot de passe, ni secret, ni jeton, ni identifiant de connexion', async () => {
    const lines: string[] = [];
    const spy = jest.spyOn(Logger.prototype, 'log').mockImplementation((m: unknown) => {
      lines.push(String(m));
    });
    try {
      const ok = server(token(), created);
      await new KeycloakIdentityAccounts(settings(), ok.http).create(account);
      const ko = server(token(), { status: 409, headers: {}, json: null });
      await new KeycloakIdentityAccounts(settings(), ko.http).create(account).catch(() => null);
    } finally {
      spy.mockRestore();
    }
    expect(lines.length).toBeGreaterThan(0);
    const all = lines.join('\n');
    for (const leak of [PASSWORD, SECRET, 'jeton-admin', 'awa@festival.test', 'Ndiaye'])
      expect(all).not.toContain(leak);
  });
});

describe('borne des droits exercés sur le serveur d’identité (ADR-346, ADR-359, règle 3)', () => {
  // Échoue si l'adaptateur gagne un appel : lecture, rôles, groupes, sessions, suppression d'un compte existant…
  const source = readFileSync(
    join(__dirname, '../../../src/identity/staff-accounts/identity-accounts.ts'),
    'utf8',
  );

  it('liste fermée de cinq actions : create, sendInvitation, removeCreated, setEnabled, resetPassword', () => {
    const methods = [...source.matchAll(/^ {2}async (\w+)\(/gm)].map((m) => m[1]);
    const declared = [
      ...source.matchAll(
        /^ {2}(?:async )?(create|sendInvitation|removeCreated|setEnabled|resetPassword)\(/gm,
      ),
    ];
    expect(new Set(declared.map((m) => m[1]))).toEqual(
      new Set(['create', 'sendInvitation', 'removeCreated', 'setEnabled', 'resetPassword']),
    );
    // Aucune autre méthode publique d'action sur le serveur d'identité.
    expect(
      methods.filter(
        (m) =>
          ![
            'create',
            'sendInvitation',
            'removeCreated',
            'setEnabled',
            'resetPassword',
            'existing',
            'call',
            'accessToken',
          ].includes(m!),
      ),
    ).toEqual([]);
  });

  it('chemins d’administration : `users`, l’envoi de l’invitation, `users/<sujet>` et `users/<sujet>/reset-password` seulement', () => {
    const paths = [
      ...[...source.matchAll(/adminUrl\(([^)]*)\)/g)].map((m) => m[1]!.trim().replace(/,$/, '')),
      ...[...source.matchAll(/this\.existing\(\s*'\w+',\s*subject,\s*target,\s*([^,]+),/g)].map(
        (m) => m[1]!.trim(),
      ),
    ].filter((p) => p !== 'path' && p !== 'path: string');
    expect(paths).toEqual([
      "'users'",
      '`users/${subject}/execute-actions-email?lifespan=${INVITATION_LIFESPAN_SECONDS}`',
      '`users/${subject}`',
      '`users/${subject}`',
      '`users/${subject}/reset-password`',
    ]);
  });

  it('méthodes : POST, PUT et DELETE (aucun GET, aucun PATCH vers l’administration)', () => {
    expect(source).not.toMatch(/'(PATCH|GET)'/);
    expect(source).not.toMatch(/role-mappings|groups|sessions|impersonation|\/credentials/);
    // execute-actions-email : un seul appel, l'invitation (ADR-375).
    expect(source.match(/execute-actions-email/g)).toHaveLength(1);
  });
});

describe('invitation par lien (ADR-375)', () => {
  it('compte sans mot de passe, puis PUT execute-actions-email : lien de 72 h, seule action UPDATE_PASSWORD', async () => {
    const sent: Reply = { status: 204, headers: {}, json: null };
    const { calls, http } = server(token(), created, sent);
    const client = new KeycloakIdentityAccounts(settings(), http);
    const { temporaryPassword: _unused, ...invited } = account;
    await client.create(invited);
    await client.sendInvitation(SUBJECT);
    expect(JSON.parse(calls[1]!.data!)).not.toHaveProperty('credentials');
    expect(`${calls[2]!.method} ${calls[2]!.url}`).toBe(
      `PUT https://id.cashless.example/admin/realms/cashless/users/${SUBJECT}/execute-actions-email?lifespan=259200`,
    );
    expect(JSON.parse(calls[2]!.data!)).toEqual(['UPDATE_PASSWORD']);
  });

  it('refus du serveur : REJECTED ; envoi d’e-mail en panne (500) : UNAVAILABLE ; sujet douteux : aucun appel', async () => {
    const refused = server(token(), { status: 400, headers: {}, json: null });
    await expect(
      new KeycloakIdentityAccounts(settings(), refused.http).sendInvitation(SUBJECT),
    ).rejects.toMatchObject({ kind: 'REJECTED' });
    const down = server(token(), { status: 500, headers: {}, json: null });
    await expect(
      new KeycloakIdentityAccounts(settings(), down.http).sendInvitation(SUBJECT),
    ).rejects.toMatchObject({ kind: 'UNAVAILABLE' });
    const none = server();
    await expect(
      new KeycloakIdentityAccounts(settings(), none.http).sendInvitation('../users'),
    ).rejects.toMatchObject({ kind: 'UNAVAILABLE' });
    expect(none.calls).toHaveLength(0);
  });
});

describe('setEnabled et resetPassword (compte de service cashless-staff-admin)', () => {
  const put = { status: 204, headers: {}, json: null } satisfies Reply;

  it('setEnabled : PUT users/<sujet> avec enabled seul ; resetPassword : mot de passe temporaire', async () => {
    const { calls, http } = server(token(), put, put);
    const client = new KeycloakIdentityAccounts(settings(), http);
    await client.setEnabled(SUBJECT, false, { platformAdmin: false });
    await client.resetPassword(SUBJECT, PASSWORD, { platformAdmin: false });
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'POST https://id.cashless.example/realms/cashless/protocol/openid-connect/token',
      `PUT https://id.cashless.example/admin/realms/cashless/users/${SUBJECT}`,
      `PUT https://id.cashless.example/admin/realms/cashless/users/${SUBJECT}/reset-password`,
    ]);
    expect(JSON.parse(calls[1]!.data!)).toEqual({ enabled: false });
    expect(JSON.parse(calls[2]!.data!)).toEqual({
      type: 'password',
      value: PASSWORD,
      temporary: true,
    });
  });

  it('toute cible PLATFORM_ADMIN est refusée par le client, SANS aucun appel (ADR-359)', async () => {
    const none = server();
    const client = new KeycloakIdentityAccounts(settings(), none.http);
    await expect(client.setEnabled(SUBJECT, false, { platformAdmin: true })).rejects.toEqual(
      new IdentityAccountError('REJECTED'),
    );
    await expect(client.resetPassword(SUBJECT, PASSWORD, { platformAdmin: true })).rejects.toEqual(
      new IdentityAccountError('REJECTED'),
    );
    expect(none.calls).toHaveLength(0);
    const fake = new FakeIdentityAccounts();
    const { subject } = await fake.create(account);
    await expect(fake.setEnabled(subject, false, { platformAdmin: true })).rejects.toEqual(
      new IdentityAccountError('REJECTED'),
    );
    expect(fake.enabled.has(subject)).toBe(false);
  });

  it('sujet douteux : aucun appel ; 404 = REJECTED ; 5xx, 403 : UNAVAILABLE ; réseau coupé : jamais de nouvel essai', async () => {
    const none = server();
    await expect(
      new KeycloakIdentityAccounts(settings(), none.http).setEnabled('../roles', true, {
        platformAdmin: false,
      }),
    ).rejects.toEqual(new IdentityAccountError('REJECTED'));
    expect(none.calls).toHaveLength(0);
    const missing = server(token(), { status: 404, headers: {}, json: null });
    await expect(
      new KeycloakIdentityAccounts(settings(), missing.http).setEnabled(SUBJECT, true, {
        platformAdmin: false,
      }),
    ).rejects.toEqual(new IdentityAccountError('REJECTED'));
    for (const status of [403, 500]) {
      const { http } = server(token(), { status, headers: {}, json: null });
      await expect(
        new KeycloakIdentityAccounts(settings(), http).setEnabled(SUBJECT, true, {
          platformAdmin: false,
        }),
      ).rejects.toEqual(new IdentityAccountError('UNAVAILABLE'));
    }
    const down = server(token(), new Error('timeout'));
    await expect(
      new KeycloakIdentityAccounts(settings(), down.http).setEnabled(SUBJECT, true, {
        platformAdmin: false,
      }),
    ).rejects.toEqual(new IdentityAccountError('UNAVAILABLE'));
    expect(down.calls).toHaveLength(2);
  });

  it('journaux : ni mot de passe, ni sujet, ni jeton', async () => {
    const lines: string[] = [];
    const spy = jest.spyOn(Logger.prototype, 'log').mockImplementation((m: unknown) => {
      lines.push(String(m));
    });
    try {
      const ok = server(token(), put, put);
      const client = new KeycloakIdentityAccounts(settings(), ok.http);
      await client.setEnabled(SUBJECT, false, { platformAdmin: false });
      await client.resetPassword(SUBJECT, PASSWORD, { platformAdmin: false });
    } finally {
      spy.mockRestore();
    }
    const all = lines.join('\n');
    expect(lines.length).toBeGreaterThan(0);
    for (const leak of [PASSWORD, SECRET, 'jeton-admin', SUBJECT]) expect(all).not.toContain(leak);
  });
});

describe('mot de passe provisoire et identifiant', () => {
  it('16 caractères, quatre familles, tirages différents', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i += 1) {
      const p = generateTemporaryPassword();
      expect(p).toHaveLength(16);
      expect(p).toMatch(/[A-Z]/);
      expect(p).toMatch(/[a-z]/);
      expect(p).toMatch(/[2-9]/);
      expect(p).toMatch(/[-_.!?@#%+=]/);
      seen.add(p);
    }
    expect(seen.size).toBe(200);
  });

  it('nom découpé en prénom et nom ; un seul mot : répété', () => {
    expect(splitDisplayName('  Awa   Ndiaye Diop ')).toEqual({
      firstName: 'Awa',
      lastName: 'Ndiaye Diop',
    });
    expect(splitDisplayName('Moussa')).toEqual({ firstName: 'Moussa', lastName: 'Moussa' });
  });

  it('identifiant : e-mail en minuscules, à défaut le téléphone ; l’un des deux exigé', () => {
    expect(parseStaffAccountCreate({ display_name: 'A', email: 'Awa@Fest.Test' })).toEqual({
      displayName: 'A',
      email: 'awa@fest.test',
      phone: null,
      login: 'awa@fest.test',
    });
    expect(parseStaffAccountCreate({ display_name: 'A', phone: '+221770000001' }).login).toBe(
      '+221770000001',
    );
    expect(() => parseStaffAccountCreate({ display_name: 'A' })).toThrow();
    expect(() =>
      parseStaffAccountCreate({ display_name: 'A', email: 'pas-une-adresse' }),
    ).toThrow();
    expect(() => parseStaffAccountCreate({ display_name: 'A', phone: '0770000001' })).toThrow();
  });
});

describe('configuration et garde de production (règle 2)', () => {
  const PRODUCTION = {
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

  it('royaume et adresse tirés de OIDC_ISSUER ; secret jamais affiché', () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      OIDC_ISSUER: 'http://localhost:8180/realms/cashless',
      IDENTITY_ADMIN_CLIENT_ID: 'cashless-staff-admin',
      IDENTITY_ADMIN_CLIENT_SECRET: SECRET,
    });
    expect(config.identityAdmin).toMatchObject({
      baseUrl: 'http://localhost:8180',
      realm: 'cashless',
      clientId: 'cashless-staff-admin',
      httpTimeoutMs: 5000,
    });
    expect(
      JSON.stringify(config, (_k, v: unknown) => (typeof v === 'bigint' ? String(v) : v)),
    ).not.toContain(SECRET);
    expect(config.externalModes.identityAdmin).toBe('fake');
    expect(
      loadConfig({
        NODE_ENV: 'test',
        OIDC_ISSUER: 'http://localhost:8180/realms/cashless',
        IDENTITY_ADMIN_BASE: 'http://127.0.0.1:8080/',
      }).identityAdmin.baseUrl,
    ).toBe('http://127.0.0.1:8080');
  });

  it('production : IDENTITY_ADMIN=fake refusé, réel par défaut, adresse en clair refusée', () => {
    expect(() => loadConfig({ ...PRODUCTION, IDENTITY_ADMIN: 'fake' })).toThrow(
      /IDENTITY_ADMIN.*fake/,
    );
    expect(() =>
      loadConfig({ ...PRODUCTION, IDENTITY_ADMIN_BASE: 'http://127.0.0.1:8080' }),
    ).toThrow(/IDENTITY_ADMIN_BASE/);
    const config = loadConfig(PRODUCTION);
    expect(config.externalModes.identityAdmin).toBe('real');
    expect(config.identityAdmin.baseUrl).toBe('https://id.cashless.example');
    expect(
      loadConfig({ ...PRODUCTION, OIDC_ISSUER: 'http://id.internal/realms/cashless' }).identityAdmin
        .baseUrl,
    ).toBeNull();
  });

  it('le faux fait refuser le démarrage en production ; le réel aussi tant qu’il n’est pas essayé', () => {
    const fake = createIdentityAccounts({
      production: false,
      identityAdmin: settings(),
    });
    expect(fake).toBeInstanceOf(FakeIdentityAccounts);
    expect(() =>
      assertNoFakeInProduction(true, { 'la création des comptes du personnel': fake }),
    ).toThrow(FakeInProductionError);
    const real = createIdentityAccounts({ production: true, identityAdmin: settings() });
    expect(real).toBeInstanceOf(KeycloakIdentityAccounts);
    expect(EXTERNAL_SERVICES).toContain(IDENTITY_ADMIN_SERVICE);
    expect(PRODUCTION_ENABLED_SERVICES).not.toContain(IDENTITY_ADMIN_SERVICE);
    expect(() =>
      assertNoFakeInProduction(true, { 'la création des comptes du personnel': real }),
    ).toThrow(UntriedInProductionError);
  });

  it('le faux : EXISTS sur un identifiant déjà créé (casse ignorée), UNAVAILABLE sur demande', async () => {
    const fake = new FakeIdentityAccounts();
    const { subject } = await fake.create(account);
    await expect(fake.create({ ...account, login: 'AWA@festival.test' })).rejects.toEqual(
      new IdentityAccountError('EXISTS'),
    );
    await expect(fake.removeCreated(subject)).resolves.toBe(true);
    fake.behavior = 'UNAVAILABLE';
    await expect(fake.create(account)).rejects.toEqual(new IdentityAccountError('UNAVAILABLE'));
  });
});
