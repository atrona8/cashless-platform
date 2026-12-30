// Adaptateur Firebase HTTP v1 (mission RE, WP06 ; ADR-476), contre un faux transport : aucun appel
// réseau. Jeton d'accès signé par le compte de service, gardé jusqu'à son expiration ; seul
// `UNREGISTERED` retire un jeton ; ni clé ni jeton dans un résultat.
import 'reflect-metadata';
import { createVerify, generateKeyPairSync } from 'node:crypto';
import { Secret } from '../../../src/psp/secret';
import { createPushSender } from '../../../src/notifier/push-sender.factory';
import { DisabledPushSender, FakePushSender } from '../../../src/notifier/push-sender.port';
import { FcmPushSender, type PushHttp } from '../../../src/notifier/fcm-push-sender';
import { loadConfig } from '../../../src/config/config';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});
const settings = {
  projectId: 'projet-essai',
  clientEmail: 'envoi@projet-essai.iam.gserviceaccount.com',
  privateKey: Secret.of(privateKey),
};
const message = { token: 'jeton-du-telephone', platform: 'IOS', title: 'T', body: 'B' } as const;

type Reply = { status: number; json: unknown } | Error;

function world(replies: Reply[], start = 1_800_000_000_000) {
  const calls: Array<{ url: string; headers: Record<string, string>; body: string }> = [];
  let now = start;
  const http: PushHttp = (url, headers, body) => {
    calls.push({ url, headers, body });
    if (url.includes('oauth2'))
      return Promise.resolve({ status: 200, json: { access_token: 'acces', expires_in: 3600 } });
    const reply = replies.shift() ?? { status: 200, json: { name: 'x' } };
    return reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply);
  };
  const sender = new FcmPushSender(settings, http, () => now);
  return { sender, calls, advance: (ms: number) => (now += ms) };
}

const error = (status: number, errorCode: string): Reply => ({
  status,
  json: { error: { status: 'X', details: [{ errorCode }] } },
});

describe('adaptateur Firebase HTTP v1', () => {
  it('signe la demande de jeton d’accès, envoie au projet, garde le jeton jusqu’à son terme', async () => {
    const { sender, calls, advance } = world([]);
    expect(await sender.send(message)).toEqual({ ok: true });
    expect(await sender.send(message)).toEqual({ ok: true });
    expect(calls.map((c) => c.url)).toEqual([
      'https://oauth2.googleapis.com/token',
      'https://fcm.googleapis.com/v1/projects/projet-essai/messages:send',
      'https://fcm.googleapis.com/v1/projects/projet-essai/messages:send',
    ]);
    const assertion = new URLSearchParams(calls[0]!.body).get('assertion')!;
    const [head, claims, signature] = assertion.split('.') as [string, string, string];
    const check = createVerify('RSA-SHA256').update(`${head}.${claims}`);
    expect(check.verify(publicKey, signature, 'base64url')).toBe(true);
    expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toEqual({
      iss: settings.clientEmail,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: 1_800_000_000,
      exp: 1_800_003_600,
    });
    expect(calls[1]!.headers.Authorization).toBe('Bearer acces');
    expect(JSON.parse(calls[1]!.body)).toEqual({
      message: { token: message.token, notification: { title: 'T', body: 'B' } },
    });
    advance(3_600_000);
    await sender.send(message);
    expect(calls.filter((c) => c.url.includes('oauth2'))).toHaveLength(2);
  });

  it('UNREGISTERED seul dit le jeton périmé ; les autres refus gardent le jeton', async () => {
    const { sender } = world([
      error(404, 'UNREGISTERED'),
      error(400, 'INVALID_ARGUMENT'),
      error(403, 'SENDER_ID_MISMATCH'),
      { status: 503, json: null },
      { status: 429, json: null },
      Object.assign(new Error('délai'), { code: 'ECONNABORTED' }),
      new Error('réseau'),
    ]);
    const results = [];
    for (let i = 0; i < 7; i += 1) results.push(await sender.send(message));
    expect(results).toEqual([
      { ok: false, code: 'REJECTED', stale: true },
      { ok: false, code: 'REJECTED', stale: false },
      { ok: false, code: 'REJECTED', stale: false },
      { ok: false, code: 'PUSH_ERROR', stale: false },
      { ok: false, code: 'PUSH_ERROR', stale: false },
      { ok: false, code: 'TIMEOUT', stale: false },
      { ok: false, code: 'PUSH_ERROR', stale: false },
    ]);
    expect(JSON.stringify(results)).not.toMatch(/jeton-du-telephone|PRIVATE/);
  });

  it('accès refusé : REJECTED, aucun envoi', async () => {
    const calls: string[] = [];
    const sender = new FcmPushSender(settings, (url) => {
      calls.push(url);
      return Promise.resolve({ status: 401, json: null });
    });
    expect(await sender.send(message)).toEqual({ ok: false, code: 'REJECTED', stale: false });
    expect(calls).toEqual(['https://oauth2.googleapis.com/token']);
  });

  it('choix : faux hors production ; en production, réel avec les clés, éteint sans elles', () => {
    const base = loadConfig();
    expect(createPushSender({ ...base, production: false, fcm: settings })).toBeInstanceOf(
      FakePushSender,
    );
    expect(createPushSender({ ...base, production: true, fcm: settings })).toBeInstanceOf(
      FcmPushSender,
    );
    const off = createPushSender({ ...base, production: true, fcm: null });
    expect(off).toBeInstanceOf(DisabledPushSender);
    expect(off.isConfigured()).toBe(false);
  });

  it('clés : les trois ou aucune, sans jamais recopier la clé', () => {
    const env = {
      FCM_PROJECT_ID: settings.projectId,
      FCM_CLIENT_EMAIL: settings.clientEmail,
      FCM_PRIVATE_KEY: privateKey.replaceAll('\n', '\\n'),
    };
    expect(loadConfig({ ...process.env, ...env }).fcm?.privateKey.reveal()).toBe(privateKey);
    expect(loadConfig().fcm).toBeNull();
    for (const bad of [
      { ...env, FCM_PROJECT_ID: '' },
      { ...env, FCM_CLIENT_EMAIL: 'x' },
      { ...env, FCM_PRIVATE_KEY: 'secret-illisible' },
    ]) {
      expect(() => loadConfig({ ...process.env, ...bad })).toThrow(/FCM_/);
      expect(() => loadConfig({ ...process.env, ...bad })).not.toThrow(/secret-illisible|BEGIN/);
    }
  });
});
