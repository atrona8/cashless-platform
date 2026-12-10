// Client sortant de l'API Cloud de Meta (mission W ; docs/SERVICES-EXTERNES.md §2.13). Un seul compte WhatsApp pour la
// plateforme (décision du porteur du 10/12/2026). Règles : aucune redirection suivie, réponse bornée à 64 Kio, au plus
// UN nouvel essai (réseau coupé, 429, 5xx ; jamais après un délai dépassé : le message a pu partir), jamais de numéro,
// de code, de jeton ni de corps dans un journal ou une erreur : seul le code d'erreur de Meta est conservé.
import { Logger } from '@nestjs/common';
import axios, { type AxiosInstance } from 'axios';
import type { WhatsAppSettings } from '../config/config';

/** Service externe de `PRODUCTION_ENABLED_SERVICES` (garde de production, mission 12b-1). */
export const WHATSAPP_SERVICE = 'whatsapp';

export const WHATSAPP_MAX_RESPONSE_BYTES = 64 * 1024;
export const WHATSAPP_RETRY_DELAY_MS = 300;
/** Meta : le numéro n'a pas WhatsApp, ou le message est impossible à remettre. */
export const META_ERROR_UNDELIVERABLE = 131026;

export type WhatsAppFailureKind =
  | 'NO_WHATSAPP'
  | 'REFUSED'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'NETWORK';

export type WhatsAppSendResult =
  | { ok: true; messageId: string }
  | { ok: false; kind: WhatsAppFailureKind; metaCode: number | null };

export interface TemplateParameter {
  type: 'text';
  text: string;
  parameter_name?: string;
}

export interface TemplateComponent {
  type: 'body' | 'button';
  sub_type?: 'url';
  index?: '0';
  parameters: TemplateParameter[];
}

export interface TemplateMessage {
  name: string;
  lang: string;
  components: TemplateComponent[];
}

export interface RawResponse {
  status: number;
  json: unknown;
}

/** Numéro E.164 avec « + » : 7 à 15 chiffres, premier chiffre non nul. */
export const E164 = /^\+[1-9][0-9]{6,14}$/;

/** Numéro masqué (tête et queue) pour un compte rendu : jamais le numéro entier. */
export function maskPhone(phone: string): string {
  return phone.length <= 7 ? '***' : `${phone.slice(0, 4)}***${phone.slice(-2)}`;
}

/** Corps d'un modèle d'authentification : code dans le corps ET dans le bouton « copier le code » (url, index 0). */
export function authenticationTemplate(code: string, name: string, lang: string): TemplateMessage {
  return {
    name,
    lang,
    components: [
      { type: 'body', parameters: [{ type: 'text', text: code }] },
      { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
    ],
  };
}

/** Variable de modèle : Meta refuse retours à la ligne, tabulations et plus de 4 espaces de suite. */
export function templateText(value: string, max: number): string {
  // eslint-disable-next-line no-control-regex
  const flat = value.replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim();
  const chars = [...flat];
  const text = chars.length <= max ? flat : `${chars.slice(0, max - 1).join('')}…`;
  return text === '' ? '-' : text;
}

export class WhatsAppCloudClient {
  readonly isFake = false;
  readonly service = WHATSAPP_SERVICE;
  private readonly logger = new Logger('WhatsAppClient');
  private readonly http: AxiosInstance;

  constructor(
    private readonly settings: WhatsAppSettings,
    private readonly sleep: (ms: number) => Promise<void> = (ms) =>
      new Promise((resolve) => setTimeout(resolve, ms)),
  ) {
    this.http = axios.create({
      timeout: settings.httpTimeoutMs,
      validateStatus: () => true,
      responseType: 'arraybuffer',
      maxRedirects: 0,
      proxy: false,
      maxContentLength: WHATSAPP_MAX_RESPONSE_BYTES,
      maxBodyLength: WHATSAPP_MAX_RESPONSE_BYTES,
      transformResponse: (data: unknown) => data,
    });
  }

  /** Jeton et numéro d'envoi posés. */
  canSend(): boolean {
    return this.settings.accessToken !== null && this.settings.phoneNumberId !== null;
  }

  private url(path: string): string {
    return `${this.settings.apiBase}/${this.settings.apiVersion}/${path}`;
  }

  /** `POST /<PHONE_NUMBER_ID>/messages`, modèle approuvé. Ne lève jamais. */
  async sendTemplate(to: string, template: TemplateMessage): Promise<WhatsAppSendResult> {
    if (!this.canSend() || !E164.test(to)) return { ok: false, kind: 'REFUSED', metaCode: null };
    const body = JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'template',
      template: {
        name: template.name,
        language: { code: template.lang },
        components: template.components,
      },
    });
    const started = Date.now();
    let attempts = 0;
    for (;;) {
      attempts += 1;
      let raw: RawResponse | null = null;
      let failure: WhatsAppFailureKind | null = null;
      try {
        raw = await this.request('POST', `${this.settings.phoneNumberId}/messages`, body);
      } catch (error) {
        failure = isTimeout(error) ? 'TIMEOUT' : 'NETWORK';
      }
      const retryable =
        attempts === 1 &&
        failure !== 'TIMEOUT' &&
        (failure !== null || raw!.status === 429 || raw!.status >= 500);
      if (retryable) {
        await this.sleep(WHATSAPP_RETRY_DELAY_MS);
        continue;
      }
      const result = failure === null ? interpretSend(raw!) : failureResult(failure);
      this.journal('send', raw?.status ?? null, result, Date.now() - started, attempts);
      return result;
    }
  }

  /** Lecture JSON (essai seulement) ; lève sur échec de transport. */
  get(path: string, bearer?: string): Promise<RawResponse> {
    return this.request('GET', path, undefined, bearer);
  }

  /** Appel unique ; `bearer` remplace le jeton du compte (essai : jeton d'app pour `debug_token`). */
  private async request(
    method: 'GET' | 'POST',
    path: string,
    body?: string,
    bearer?: string,
  ): Promise<RawResponse> {
    const token = bearer ?? this.settings.accessToken?.reveal() ?? '';
    const res = await this.http.request<ArrayBuffer>({
      method,
      url: this.url(path),
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      data: body,
    });
    const text = Buffer.from(res.data ?? []).toString('utf8');
    let json: unknown = null;
    try {
      json = text === '' ? null : JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, json };
  }

  private journal(
    operation: string,
    status: number | null,
    result: WhatsAppSendResult,
    durationMs: number,
    attempts: number,
  ): void {
    // Ni numéro, ni code, ni jeton, ni corps : état, code d'erreur de Meta, durée.
    this.logger.log(
      JSON.stringify({
        service: WHATSAPP_SERVICE,
        operation,
        status,
        ok: result.ok,
        metaCode: result.ok ? null : result.metaCode,
        durationMs,
        attempts,
      }),
    );
  }
}

function isTimeout(error: unknown): boolean {
  const code = (error as { code?: unknown })?.code;
  return code === 'ECONNABORTED' || code === 'ETIMEDOUT';
}

function failureResult(kind: WhatsAppFailureKind): WhatsAppSendResult {
  return { ok: false, kind, metaCode: null };
}

/** Réponse de `/messages` : succès = `messages[0].id` ; sinon `error.code` de Meta (jamais son texte). */
export function interpretSend(raw: RawResponse): WhatsAppSendResult {
  const json = raw.json as {
    messages?: Array<{ id?: unknown }>;
    error?: { code?: unknown };
  } | null;
  const id = json?.messages?.[0]?.id;
  if (raw.status >= 200 && raw.status < 300 && typeof id === 'string' && id.length > 0)
    return { ok: true, messageId: id };
  const code = typeof json?.error?.code === 'number' ? json.error.code : null;
  if (code === META_ERROR_UNDELIVERABLE) return { ok: false, kind: 'NO_WHATSAPP', metaCode: code };
  if (raw.status === 429 || code === 130429 || code === 131056)
    return { ok: false, kind: 'RATE_LIMITED', metaCode: code };
  return { ok: false, kind: 'REFUSED', metaCode: code };
}
