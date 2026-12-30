// Adaptateur Firebase Cloud Messaging, API HTTP v1, sans dépendance nouvelle (mission RE, WP06 ;
// ADR-476). Jeton d'accès OAuth 2.0 du compte de service : assertion JWT RS256 signée par
// `node:crypto`. Adresses fixes (aucune variable ne les change). Ni clé, ni jeton, ni corps dans un
// journal ou un résultat. Non essayé contre le vrai service : refusé en production.
// A FAIRE RELIRE PAR UNE PERSONNE (clé privée du compte de service).
import { createSign } from 'node:crypto';
import axios from 'axios';
import type { FcmSettings } from '../config/config';
import {
  PUSH_SERVICE,
  type PushMessage,
  type PushResult,
  type PushSender,
} from './push-sender.port';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const TIMEOUT_MS = 5000;

export type PushHttp = (
  url: string,
  headers: Record<string, string>,
  body: string,
) => Promise<{ status: number; json: unknown }>;

const postOverHttps: PushHttp = async (url, headers, body) => {
  const res = await axios.post<unknown>(url, body, {
    headers,
    timeout: TIMEOUT_MS,
    maxRedirects: 0,
    proxy: false,
    maxContentLength: 65_536,
    validateStatus: () => true,
  });
  return { status: res.status, json: res.data };
};

const encode = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url');

function failed(status: number): PushResult {
  const code = status === 429 || status >= 500 ? 'PUSH_ERROR' : 'REJECTED';
  return { ok: false, code, stale: false };
}

/** Seul `UNREGISTERED` dit le jeton périmé : les autres refus peuvent venir de nos réglages. */
function isUnregistered(json: unknown): boolean {
  const details = (json as { error?: { details?: unknown } } | null)?.error?.details;
  return (
    Array.isArray(details) &&
    details.some((d) => (d as { errorCode?: unknown } | null)?.errorCode === 'UNREGISTERED')
  );
}

export class FcmPushSender implements PushSender {
  readonly isFake = false;
  readonly service = PUSH_SERVICE;
  private access: { token: string; until: number } | null = null;

  constructor(
    private readonly settings: FcmSettings,
    private readonly http: PushHttp = postOverHttps,
    private readonly now: () => number = Date.now,
  ) {}

  isConfigured(): boolean {
    return true;
  }

  async send(message: PushMessage): Promise<PushResult> {
    try {
      const access = await this.accessToken();
      if (typeof access !== 'string') return access;
      const res = await this.http(
        `https://fcm.googleapis.com/v1/projects/${this.settings.projectId}/messages:send`,
        { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        JSON.stringify({
          message: {
            token: message.token,
            notification: { title: message.title, body: message.body },
          },
        }),
      );
      if (res.status === 200) return { ok: true };
      if (res.status === 401) this.access = null;
      if (res.status === 404 && isUnregistered(res.json))
        return { ok: false, code: 'REJECTED', stale: true };
      return failed(res.status);
    } catch (error) {
      const timeout = (error as { code?: unknown }).code === 'ECONNABORTED';
      return { ok: false, code: timeout ? 'TIMEOUT' : 'PUSH_ERROR', stale: false };
    }
  }

  private async accessToken(): Promise<string | PushResult> {
    if (this.access && this.now() < this.access.until) return this.access.token;
    const iat = Math.floor(this.now() / 1000);
    const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
      iss: this.settings.clientEmail,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat,
      exp: iat + 3600,
    })}`;
    const signature = createSign('RSA-SHA256')
      .update(unsigned)
      .sign(this.settings.privateKey.reveal(), 'base64url');
    const res = await this.http(
      TOKEN_URL,
      { 'Content-Type': 'application/x-www-form-urlencoded' },
      new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: `${unsigned}.${signature}`,
      }).toString(),
    );
    const body = res.json as { access_token?: unknown; expires_in?: unknown } | null;
    if (res.status !== 200 || typeof body?.access_token !== 'string') return failed(res.status);
    const lifetime = typeof body.expires_in === 'number' ? body.expires_in : 0;
    this.access = { token: body.access_token, until: this.now() + (lifetime - 60) * 1000 };
    return this.access.token;
  }
}
