// Faux serveur de l'API Cloud de Meta (mission W) : répond comme la documentation lue le 10/12/2026 (aucun appel réseau
// réel). `POST /<version>/<id>/messages` rend `messages[0].id` ou l'erreur configurée ; les `GET` de l'essai rendent
// l'état du numéro, `debug_token` et la liste des modèles.
import { startFakeServer, type FakeServer, type RecordedRequest } from './http-fake';

export const META_TEST_TOKEN = 'EAAG-jeton-de-test-tres-unique-4242';
export const META_TEST_APP_SECRET = 'secret-app-de-test-tres-unique-5353';
export const META_TEST_VERIFY_TOKEN = 'jeton-de-verification-tres-unique-6464';
export const META_PHONE_NUMBER_ID = '109876543210987';
export const META_WABA_ID = '208765432109876';
export const META_MESSAGE_ID = 'wamid.HBgLMjIxNzcxMjM0NTY3FQIAERgSQUFBQUFBQUFBQUFBQUFBQQA=';

export type MetaScript =
  | { kind: 'ok' }
  | { kind: 'error'; status: number; code: number }
  | { kind: 'hang' }
  | { kind: 'redirect' };

export interface FakeMeta extends FakeServer {
  /** Réponses successives de `/messages` (la dernière se répète). */
  script: MetaScript[];
  templates: Array<{ name: string; status: string; language: string }>;
  tokenValid: boolean;
  sends(): RecordedRequest[];
}

export async function startFakeMeta(): Promise<FakeMeta> {
  const state = { script: [{ kind: 'ok' }] as MetaScript[] };
  const meta = {} as FakeMeta;
  const server = await startFakeServer((req, res) => {
    const json = (status: number, body: unknown): void => {
      res.statusCode = status;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(body));
    };
    const path = req.path.split('?')[0]!;
    if (req.method === 'POST' && path.endsWith('/messages')) {
      // La requête courante est déjà enregistrée : son rang dans le scénario est le nombre d'envois moins un.
      const step = meta.script[Math.min(meta.sends().length - 1, meta.script.length - 1)]!;
      if (step.kind === 'hang') return;
      if (step.kind === 'redirect') {
        res.statusCode = 302;
        res.setHeader('location', 'http://127.0.0.1:1/ailleurs');
        res.end();
        return;
      }
      if (step.kind === 'error')
        return json(step.status, {
          error: {
            message: 'TEXTE-DE-META-A-NE-JAMAIS-JOURNALISER',
            type: 'OAuthException',
            code: step.code,
          },
        });
      return json(200, {
        messaging_product: 'whatsapp',
        contacts: [{ input: '+221771234567', wa_id: '221771234567' }],
        messages: [{ id: META_MESSAGE_ID }],
      });
    }
    if (path.endsWith('/debug_token')) return json(200, { data: { is_valid: meta.tokenValid } });
    if (path.endsWith('/message_templates')) {
      const name = new URL(req.path, 'http://x').searchParams.get('name');
      return json(200, { data: meta.templates.filter((t) => name === null || t.name === name) });
    }
    if (path.endsWith(`/${META_PHONE_NUMBER_ID}`))
      return json(200, {
        verified_name: 'Cashless',
        quality_rating: 'GREEN',
        id: META_PHONE_NUMBER_ID,
      });
    return json(404, { error: { code: 100 } });
  });
  Object.assign(meta, server, {
    script: state.script,
    templates: [
      { name: 'cashless_code', status: 'APPROVED', language: 'fr' },
      { name: 'cashless_rappel', status: 'APPROVED', language: 'fr' },
    ],
    tokenValid: true,
    sends: () => server.requests.filter((r) => r.method === 'POST'),
  });
  return meta;
}

/** Variables d'environnement qui pointent la configuration sur le faux serveur. */
export function metaEnv(meta: FakeMeta, extra: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'test',
    WHATSAPP: 'real',
    WHATSAPP_API_BASE: meta.url,
    WHATSAPP_ACCESS_TOKEN: META_TEST_TOKEN,
    WHATSAPP_PHONE_NUMBER_ID: META_PHONE_NUMBER_ID,
    WHATSAPP_WABA_ID: META_WABA_ID,
    WHATSAPP_APP_SECRET: META_TEST_APP_SECRET,
    WHATSAPP_VERIFY_TOKEN: META_TEST_VERIFY_TOKEN,
    WHATSAPP_OTP_TEMPLATE_NAME: 'cashless_code',
    WHATSAPP_NOTIFY_TEMPLATE_NAME: 'cashless_rappel',
    ...extra,
  };
}
