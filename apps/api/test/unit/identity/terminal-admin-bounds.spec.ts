// Borne du compte de service du royaume `cashless-terminal` (mission E, WP06 ; ADR-359 étendu, interfaces.md §5) :
// six actions seulement, aucune autre requête d'administration ne passe ; aucune redirection ; ni PIN, ni secret, ni
// jeton dans un journal ou une erreur.
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import type { TerminalIdentitySettings } from '../../../src/config/config';
import { Secret } from '../../../src/psp/secret';
import {
  KeycloakTerminalIdentity,
  TerminalIdentityError,
  type TerminalHttp,
} from '../../../src/identity/staff-accounts/terminal-identity';

const SUBJECT = '0b8a3c5e-1d2f-4a6b-9c8d-7e6f5a4b3c2d';
const CRED = '7f2d9c1e-3a4b-4c5d-8e6f-1a2b3c4d5e6f';
const PIN = '482916';
const ADMIN_SECRET = 'secret-admin-terminal-0123456789-abcdefgh';
const SESSION_SECRET = 'secret-session-terminal-0123456789-abcdef';
const APPROVAL_SECRET = 'secret-approbation-terminal-0123456789-abc';
const BASE = 'https://id.cashless.example';
const REALM = 'cashless-terminal';

const settings = (over: Partial<TerminalIdentitySettings> = {}): TerminalIdentitySettings => ({
  mode: 'real',
  issuer: `${BASE}/realms/${REALM}`,
  jwksUri: `${BASE}/realms/${REALM}/protocol/openid-connect/certs`,
  sessionAudience: 'cashless-api',
  baseUrl: BASE,
  realm: REALM,
  session: { clientId: 'cashless-terminal-session', clientSecret: Secret.of(SESSION_SECRET) },
  approval: { clientId: 'cashless-terminal-approval', clientSecret: Secret.of(APPROVAL_SECRET) },
  admin: { clientId: 'cashless-terminal-admin', clientSecret: Secret.of(ADMIN_SECRET) },
  httpTimeoutMs: 5000,
  ...over,
});

type Call = Parameters<TerminalHttp>[0];
type Reply = Awaited<ReturnType<TerminalHttp>>;
const reply = (status: number, json: unknown = null, headers: Reply['headers'] = {}): Reply => ({
  status,
  headers,
  json,
});

/** Serveur simulé : répond d'après la requête, garde les appels. */
function server(answer: (call: Call) => Reply | Error) {
  const calls: Call[] = [];
  const http: TerminalHttp = (call) => {
    calls.push(call);
    if (
      call.url.endsWith('/protocol/openid-connect/token') &&
      call.data?.includes('client_credentials')
    )
      return Promise.resolve(reply(200, { access_token: 'jeton-admin', expires_in: 300 }));
    const next = answer(call);
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  };
  return { calls, http };
}

const ok = (call: Call): Reply => {
  if (call.method === 'POST' && call.url.endsWith('/users'))
    return reply(201, null, { location: `${BASE}/admin/realms/${REALM}/users/${SUBJECT}` });
  if (call.method === 'GET' && call.url.endsWith('/credentials'))
    return reply(200, [
      { id: CRED, type: 'password' },
      { id: '11111111-2222-4333-8444-555555555555', type: 'otp' },
    ]);
  if (call.method === 'GET') return reply(200, { disabled: false, numFailures: 2 });
  return reply(204);
};

/** La liste fermée du §5 : (méthode, chemin d'administration relatif au royaume). */
const CLOSED_LIST: Array<[string, RegExp]> = [
  ['POST', /^users$/], // createUser
  ['PUT', new RegExp(`^users/${SUBJECT}$`)], // setEnabled
  ['PUT', new RegExp(`^users/${SUBJECT}/reset-password$`)], // setPassword
  ['GET', new RegExp(`^users/${SUBJECT}/credentials$`)], // deleteCredential (identifiant du mot de passe)
  ['DELETE', new RegExp(`^users/${SUBJECT}/credentials/${CRED}$`)], // deleteCredential
  ['GET', new RegExp(`^attack-detection/brute-force/users/${SUBJECT}$`)], // getBruteForceStatus
  ['DELETE', new RegExp(`^attack-detection/brute-force/users/${SUBJECT}$`)], // clearBruteForce
];
const ADMIN_PREFIX = `${BASE}/admin/realms/${REALM}/`;

function isAllowed(call: Call): boolean {
  if (call.url === `${BASE}/realms/${REALM}/protocol/openid-connect/token`)
    return call.method === 'POST';
  if (!call.url.startsWith(ADMIN_PREFIX)) return false;
  const path = call.url.slice(ADMIN_PREFIX.length);
  return CLOSED_LIST.some(([method, re]) => method === call.method && re.test(path));
}

describe('compte de service du royaume des terminaux : liste fermée (interfaces.md §5)', () => {
  it('les six actions passent et toute requête émise est dans la liste fermée', async () => {
    const { calls, http } = server(ok);
    const client = new KeycloakTerminalIdentity(settings(), http);
    await expect(client.createMirror('0b8a3c5e')).resolves.toEqual({ subject: SUBJECT });
    await client.setEnabled(SUBJECT, false);
    await client.setPin(SUBJECT, PIN);
    await client.clearPin(SUBJECT);
    await expect(client.bruteForceStatus(SUBJECT)).resolves.toEqual({
      disabled: false,
      failures: 2,
    });
    await client.clearBruteForce(SUBJECT);
    const admin = calls.filter((c) => c.url.startsWith(ADMIN_PREFIX));
    expect(admin.map((c) => `${c.method} ${c.url.slice(ADMIN_PREFIX.length)}`)).toEqual([
      'POST users',
      `PUT users/${SUBJECT}`,
      `PUT users/${SUBJECT}/reset-password`,
      `GET users/${SUBJECT}/credentials`,
      `DELETE users/${SUBJECT}/credentials/${CRED}`,
      `GET attack-detection/brute-force/users/${SUBJECT}`,
      `DELETE attack-detection/brute-force/users/${SUBJECT}`,
    ]);
    for (const call of calls) expect(isAllowed(call)).toBe(true);
    // Seul le mot de passe est supprimé : jamais un autre identifiant (autre type) du compte.
    expect(
      calls.some((c) => c.url.endsWith('/credentials/11111111-2222-4333-8444-555555555555')),
    ).toBe(false);
  });

  it('corps exacts : miroir sans e-mail ni nom, PIN non temporaire, mise à jour partielle', async () => {
    const { calls, http } = server(ok);
    const client = new KeycloakTerminalIdentity(settings(), http);
    await client.createMirror('0b8a3c5e');
    await client.setEnabled(SUBJECT, true);
    await client.setPin(SUBJECT, PIN);
    const bodies = calls.filter((c) => c.data !== undefined && c.url.startsWith(ADMIN_PREFIX));
    expect(JSON.parse(bodies[0]!.data!)).toEqual({ username: '0b8a3c5e', enabled: true });
    expect(JSON.parse(bodies[1]!.data!)).toEqual({ enabled: true });
    expect(JSON.parse(bodies[2]!.data!)).toEqual({
      type: 'password',
      value: PIN,
      temporary: false,
    });
  });

  it('le contrôle de borne attrape une requête hors liste (suppression, rôle, lecture du compte)', () => {
    const outside: Call[] = [
      { method: 'DELETE', url: `${ADMIN_PREFIX}users/${SUBJECT}`, headers: {} },
      { method: 'GET', url: `${ADMIN_PREFIX}users/${SUBJECT}`, headers: {} },
      { method: 'POST', url: `${ADMIN_PREFIX}users/${SUBJECT}/role-mappings/realm`, headers: {} },
      { method: 'PUT', url: `${ADMIN_PREFIX}users/${SUBJECT}/groups/${CRED}`, headers: {} },
      { method: 'GET', url: `${BASE}/admin/realms/cashless/users`, headers: {} },
      { method: 'POST', url: `${ADMIN_PREFIX}users/${SUBJECT}/credentials`, headers: {} },
    ];
    for (const call of outside) expect(isAllowed(call)).toBe(false);
  });

  it('identifiant de personne hors forme : refusé avant tout appel d’administration', async () => {
    const { calls, http } = server(ok);
    const client = new KeycloakTerminalIdentity(settings(), http);
    for (const bad of ['../admin', `${SUBJECT}/../x`, 'abc', '']) {
      await expect(client.setEnabled(bad, true)).rejects.toEqual(
        new TerminalIdentityError('REJECTED'),
      );
      await expect(client.clearPin(bad)).rejects.toEqual(new TerminalIdentityError('REJECTED'));
    }
    expect(calls).toHaveLength(0);
  });

  it('PIN refusé par la politique (400) : REJECTED ; jamais de nouvel essai sur une écriture réseau', async () => {
    const refused = server((c) => (c.method === 'PUT' ? reply(400) : ok(c)));
    await expect(
      new KeycloakTerminalIdentity(settings(), refused.http).setPin(SUBJECT, '12345'),
    ).rejects.toEqual(new TerminalIdentityError('REJECTED'));
    const broken = server(() => new Error('timeout'));
    await expect(
      new KeycloakTerminalIdentity(settings(), broken.http).createMirror('x'),
    ).rejects.toEqual(new TerminalIdentityError('UNAVAILABLE'));
    // jeton (1 appel, réussi) puis l'écriture (1 appel) : aucun nouvel essai.
    expect(broken.calls).toHaveLength(2);
  });

  it('401 : jeton renouvelé une seule fois ; 403 et 5xx : UNAVAILABLE', async () => {
    let n = 0;
    const retried = server((c) => (n++ === 0 ? reply(401) : ok(c)));
    await expect(
      new KeycloakTerminalIdentity(settings(), retried.http).clearBruteForce(SUBJECT),
    ).resolves.toBeUndefined();
    const twice = server(() => reply(401));
    await expect(
      new KeycloakTerminalIdentity(settings(), twice.http).clearBruteForce(SUBJECT),
    ).rejects.toEqual(new TerminalIdentityError('UNAVAILABLE'));
    for (const status of [403, 500, 503]) {
      const s = server(() => reply(status));
      await expect(
        new KeycloakTerminalIdentity(settings(), s.http).clearBruteForce(SUBJECT),
      ).rejects.toEqual(new TerminalIdentityError('UNAVAILABLE'));
    }
  });

  it('réglage incomplet : UNAVAILABLE sans aucun appel', async () => {
    const { calls, http } = server(ok);
    const client = new KeycloakTerminalIdentity(
      settings({ admin: { clientId: 'cashless-terminal-admin', clientSecret: null } }),
      http,
    );
    await expect(client.setEnabled(SUBJECT, true)).rejects.toEqual(
      new TerminalIdentityError('UNAVAILABLE'),
    );
    await expect(client.passwordGrant('SESSION', 'x', PIN)).rejects.toEqual(
      new TerminalIdentityError('UNAVAILABLE'),
    );
    expect(calls).toHaveLength(0);
  });
});

describe('direct grant : un client par usage, refus nets', () => {
  it('SESSION et APPROVAL utilisent chacun leur client et leur secret', async () => {
    const { calls, http } = server(() => reply(200, { access_token: 'jwt', expires_in: 300 }));
    const client = new KeycloakTerminalIdentity(settings(), http);
    await expect(client.passwordGrant('SESSION', 'u1', PIN)).resolves.toEqual({
      accessToken: 'jwt',
      expiresIn: 300,
    });
    await client.passwordGrant('APPROVAL', 'u1', PIN);
    const forms = calls.map((c) => new URLSearchParams(c.data));
    expect(forms[0]!.get('client_id')).toBe('cashless-terminal-session');
    expect(forms[0]!.get('client_secret')).toBe(SESSION_SECRET);
    expect(forms[1]!.get('client_id')).toBe('cashless-terminal-approval');
    expect(forms[1]!.get('client_secret')).toBe(APPROVAL_SECRET);
    for (const f of forms) expect(f.get('grant_type')).toBe('password');
    expect(
      calls.every((c) => c.url === `${BASE}/realms/${REALM}/protocol/openid-connect/token`),
    ).toBe(true);
  });

  it('400 et 401 : REJECTED ; 5xx et réseau : UNAVAILABLE ; un seul appel à chaque fois', async () => {
    for (const [status, kind] of [
      [400, 'REJECTED'],
      [401, 'REJECTED'],
      [500, 'UNAVAILABLE'],
      [503, 'UNAVAILABLE'],
    ] as const) {
      const s = server(() => reply(status, { error: 'invalid_grant' }));
      await expect(
        new KeycloakTerminalIdentity(settings(), s.http).passwordGrant('SESSION', 'u1', PIN),
      ).rejects.toEqual(new TerminalIdentityError(kind));
      expect(s.calls).toHaveLength(1);
    }
    const down = server(() => new Error('ECONNRESET'));
    await expect(
      new KeycloakTerminalIdentity(settings(), down.http).passwordGrant('SESSION', 'u1', PIN),
    ).rejects.toEqual(new TerminalIdentityError('UNAVAILABLE'));
  });
});

describe('secrets : ni PIN, ni secret, ni jeton dans un journal ou une erreur', () => {
  it('journaux et messages d’erreur de toutes les opérations', async () => {
    const lines: string[] = [];
    const spies = (['log', 'warn', 'error', 'debug', 'verbose'] as const).map((level) =>
      jest.spyOn(Logger.prototype, level).mockImplementation((...args: unknown[]) => {
        lines.push(String(args[0]));
      }),
    );
    const errors: string[] = [];
    try {
      const run = async (answer: (c: Call) => Reply | Error) => {
        const { http } = server(answer);
        const client = new KeycloakTerminalIdentity(settings(), http);
        for (const action of [
          () => client.createMirror('0b8a3c5e'),
          () => client.setEnabled(SUBJECT, false),
          () => client.setPin(SUBJECT, PIN),
          () => client.clearPin(SUBJECT),
          () => client.bruteForceStatus(SUBJECT),
          () => client.clearBruteForce(SUBJECT),
          () => client.passwordGrant('SESSION', '0b8a3c5e', PIN),
          () => client.passwordGrant('APPROVAL', '0b8a3c5e', PIN),
        ])
          try {
            await action();
          } catch (error) {
            errors.push(String((error as Error).message), JSON.stringify(error));
          }
      };
      await run(ok);
      await run(() => reply(400, { error_description: PIN }));
      await run(() => reply(500));
      await run(() => new Error(`réseau ${PIN} ${ADMIN_SECRET}`));
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
    expect(lines.length).toBeGreaterThan(0);
    const all = [...lines, ...errors].join('\n');
    for (const secret of [PIN, ADMIN_SECRET, SESSION_SECRET, APPROVAL_SECRET, 'jeton-admin', 'jwt'])
      expect(all).not.toContain(secret);
    expect(all).not.toContain('0b8a3c5e-1d2f'); // aucun identifiant de personne non plus
    expect(JSON.stringify(settings())).not.toContain(ADMIN_SECRET);
    expect(String(settings().admin.clientSecret)).toBe('[secret]');
  });

  it('le transport ne suit aucune redirection et borne la réponse à 64 Kio', () => {
    const source = readFileSync(
      join(__dirname, '../../../src/identity/staff-accounts/terminal-identity.ts'),
      'utf8',
    );
    expect(source).toMatch(/maxRedirects: 0/);
    expect(source).toMatch(/maxContentLength: TERMINAL_MAX_RESPONSE_BYTES/);
    expect(source).toMatch(/TERMINAL_MAX_RESPONSE_BYTES = 64 \* 1024/);
  });
});
