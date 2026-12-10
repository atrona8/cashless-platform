// Adaptateur WhatsApp (mission W) contre un faux serveur de Meta local : forme exacte de la requête (modèle
// d'authentification, bouton `url` d'index 0, jeton en `Authorization`), issue de chaque réponse, bornes (un seul nouvel
// essai, aucun après un délai dépassé, aucune redirection), accusés par le pont, aucun numéro, code ni jeton journalisé.
import { Logger } from '@nestjs/common';
import { loadConfig, type WhatsAppSettings } from '../../../src/config/config';
import { WhatsAppCloudClient } from '../../../src/whatsapp/whatsapp-client';
import { WhatsAppDeliveryBus } from '../../../src/whatsapp/whatsapp-delivery-bus';
import {
  RealWhatsAppOtpProvider,
  WhatsAppConfigError,
} from '../../../src/whatsapp/whatsapp-otp-provider';
import { RealWhatsAppNotificationSender } from '../../../src/whatsapp/whatsapp-notification-sender';
import {
  META_MESSAGE_ID,
  META_PHONE_NUMBER_ID,
  META_TEST_TOKEN,
  metaEnv,
  startFakeMeta,
  type FakeMeta,
} from '../../support/fake-servers/meta-whatsapp';

const PHONE = '+221771234567';
let meta: FakeMeta;

const settings = (extra: NodeJS.ProcessEnv = {}): WhatsAppSettings =>
  loadConfig(metaEnv(meta, extra)).whatsapp;
const noSleep = (): Promise<void> => Promise.resolve();

beforeAll(async () => {
  meta = await startFakeMeta();
});
afterAll(async () => {
  await meta.close();
});
beforeEach(() => {
  meta.requests.length = 0;
  meta.script.splice(0, meta.script.length, { kind: 'ok' });
});

function otpProvider(extra: NodeJS.ProcessEnv = {}) {
  const s = settings(extra);
  const bus = new WhatsAppDeliveryBus();
  return {
    provider: new RealWhatsAppOtpProvider(new WhatsAppCloudClient(s, noSleep), s, bus),
    bus,
  };
}

describe('code du festivalier (modèle d’authentification)', () => {
  it('envoie le code dans le corps ET dans le bouton url d’index 0, jeton en Authorization', async () => {
    const { provider } = otpProvider();
    const result = await provider.send(PHONE, '482913');
    expect(result).toEqual({ accepted: true, deliveryRef: META_MESSAGE_ID });
    const [request] = meta.sends();
    expect(request!.path).toBe(`/v20.0/${META_PHONE_NUMBER_ID}/messages`);
    expect(request!.headers.authorization).toBe(`Bearer ${META_TEST_TOKEN}`);
    expect(JSON.parse(request!.body.toString())).toEqual({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: PHONE,
      type: 'template',
      template: {
        name: 'cashless_code',
        language: { code: 'fr' },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: '482913' }] },
          {
            type: 'button',
            sub_type: 'url',
            index: '0',
            parameters: [{ type: 'text', text: '482913' }],
          },
        ],
      },
    });
  });

  it('langue et version configurées', async () => {
    const { provider } = otpProvider({
      WHATSAPP_OTP_TEMPLATE_LANG: 'en',
      WHATSAPP_API_VERSION: 'v21.0',
    });
    await provider.send(PHONE, '123456');
    expect(meta.sends()[0]!.path).toBe(`/v21.0/${META_PHONE_NUMBER_ID}/messages`);
    expect(JSON.parse(meta.sends()[0]!.body.toString()).template.language.code).toBe('en');
  });

  it('131026 (pas de WhatsApp) : noWhatsApp, bascule immédiate ; aucun nouvel essai', async () => {
    meta.script.splice(0, 1, { kind: 'error', status: 400, code: 131026 });
    const { provider } = otpProvider();
    expect(await provider.send(PHONE, '123456')).toEqual({ accepted: false, noWhatsApp: true });
    expect(meta.sends()).toHaveLength(1);
  });

  it('autre refus (jeton expiré 190, modèle absent 132001) : accepted false, sans noWhatsApp', async () => {
    for (const code of [190, 132001]) {
      meta.requests.length = 0;
      meta.script.splice(0, 1, { kind: 'error', status: 401, code });
      const { provider } = otpProvider();
      expect(await provider.send(PHONE, '123456')).toEqual({ accepted: false });
      expect(meta.sends()).toHaveLength(1);
    }
  });

  it('un seul nouvel essai sur 5xx : erreur puis succès = accepté ; deux erreurs = refusé après 2 appels', async () => {
    meta.script.splice(0, 1, { kind: 'error', status: 503, code: 2 }, { kind: 'ok' });
    expect((await otpProvider().provider.send(PHONE, '123456')).accepted).toBe(true);
    expect(meta.sends()).toHaveLength(2);
    meta.requests.length = 0;
    meta.script.splice(0, 2, { kind: 'error', status: 503, code: 2 });
    expect((await otpProvider().provider.send(PHONE, '123456')).accepted).toBe(false);
    expect(meta.sends()).toHaveLength(2);
  });

  it('délai dépassé : refusé, jamais de nouvel essai (le message a pu partir)', async () => {
    meta.script.splice(0, 1, { kind: 'hang' });
    const { provider } = otpProvider({ WHATSAPP_HTTP_TIMEOUT_MS: '1000' });
    expect(await provider.send(PHONE, '123456')).toEqual({ accepted: false });
    expect(meta.sends()).toHaveLength(1);
  }, 15_000);

  it('aucune redirection suivie', async () => {
    meta.script.splice(0, 1, { kind: 'redirect' });
    expect(await otpProvider().provider.send(PHONE, '123456')).toEqual({ accepted: false });
    expect(meta.requests).toHaveLength(1);
  });

  it('numéro non E.164 ou code de plus de 15 caractères : refusé sans appel', async () => {
    const { provider } = otpProvider();
    expect(await provider.send('0771234567', '123456')).toEqual({ accepted: false });
    expect(await provider.send(PHONE, '1234567890123456')).toEqual({ accepted: false });
    expect(await provider.send(PHONE, '')).toEqual({ accepted: false });
    expect(meta.requests).toHaveLength(0);
    expect((await provider.send(PHONE, '123456789012345')).accepted).toBe(true);
  });

  it('l’accusé du webhook (pont) arrive à l’écouteur de la chaîne avec la référence de l’envoi', async () => {
    const { provider, bus } = otpProvider();
    const acked: string[] = [];
    provider.onDelivery((ref) => acked.push(ref));
    const result = await provider.send(PHONE, '123456');
    bus.publish(result.deliveryRef!);
    expect(acked).toEqual([META_MESSAGE_ID]);
  });

  it('réglage manquant : construction refusée, variable nommée', () => {
    const s = settings();
    const bus = new WhatsAppDeliveryBus();
    const build = (over: Partial<WhatsAppSettings>) =>
      new RealWhatsAppOtpProvider(new WhatsAppCloudClient(s), { ...s, ...over }, bus);
    expect(() => build({ accessToken: null })).toThrow(/WHATSAPP_ACCESS_TOKEN/);
    expect(() => build({ phoneNumberId: null })).toThrow(/WHATSAPP_PHONE_NUMBER_ID/);
    expect(() => build({ otpTemplate: { name: null, lang: 'fr' } })).toThrow(WhatsAppConfigError);
  });

  it('aucun numéro, code, jeton ni texte de Meta dans les journaux ; le code d’erreur y figure', async () => {
    const lines: string[] = [];
    const spies = (['log', 'warn', 'error', 'debug', 'verbose'] as const).map((level) =>
      jest.spyOn(Logger.prototype, level).mockImplementation((...args: unknown[]) => {
        lines.push(args.map(String).join(' '));
      }),
    );
    try {
      meta.script.splice(0, 1, { kind: 'error', status: 400, code: 131026 });
      await otpProvider().provider.send(PHONE, '987654');
      meta.script.splice(0, 1, { kind: 'ok' });
      await otpProvider().provider.send(PHONE, '987654');
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
    const text = lines.join('\n');
    expect(text).toContain('131026');
    for (const secret of [
      PHONE,
      '221771234567',
      '987654',
      META_TEST_TOKEN,
      'TEXTE-DE-META',
      META_MESSAGE_ID,
    ])
      expect(text).not.toContain(secret);
  });
});

describe('notifications COM-08 (modèle utility, variables nommées)', () => {
  const sender = (extra: NodeJS.ProcessEnv = {}) => {
    const s = settings(extra);
    return new RealWhatsAppNotificationSender(new WhatsAppCloudClient(s, noSleep), s);
  };

  it('envoie trois variables nommées, nettoyées (retours à la ligne, longueur)', async () => {
    const result = await sender().send({
      to: PHONE,
      kindLabel: 'Rappel',
      eventName: `Festival\n du     Lac ${'x'.repeat(100)}`,
      stepLabel: 'la clôture',
    });
    expect(result).toEqual({ ok: true });
    const body = JSON.parse(meta.sends()[0]!.body.toString());
    expect(body.template.name).toBe('cashless_rappel');
    const params = body.template.components[0].parameters as Array<{
      parameter_name: string;
      text: string;
    }>;
    expect(params.map((p) => p.parameter_name)).toEqual(['kind_label', 'event_name', 'step_label']);
    expect(params[1]!.text).not.toMatch(/[\n\t]| {2}/);
    expect([...params[1]!.text].length).toBeLessThanOrEqual(60);
    expect(body.template.components).toHaveLength(1);
  });

  it('non configuré (pas de nom de modèle) : isConfigured faux, aucun appel', async () => {
    const s = sender({ WHATSAPP_NOTIFY_TEMPLATE_NAME: '' });
    expect(s.isConfigured()).toBe(false);
    expect(await s.send({ to: PHONE, kindLabel: 'a', eventName: 'b', stepLabel: 'c' })).toEqual({
      ok: false,
      code: 'REJECTED',
    });
    expect(meta.requests).toHaveLength(0);
  });

  it('codes d’échec fermés : délai = TIMEOUT, 131026 = REJECTED, autre = WHATSAPP_ERROR', async () => {
    const message = { to: PHONE, kindLabel: 'a', eventName: 'b', stepLabel: 'c' };
    meta.script.splice(0, 1, { kind: 'error', status: 400, code: 131026 });
    expect(await sender().send(message)).toEqual({ ok: false, code: 'REJECTED' });
    meta.script.splice(0, 1, { kind: 'error', status: 400, code: 132001 });
    expect(await sender().send(message)).toEqual({ ok: false, code: 'WHATSAPP_ERROR' });
    meta.script.splice(0, 1, { kind: 'hang' });
    expect(await sender({ WHATSAPP_HTTP_TIMEOUT_MS: '1000' }).send(message)).toEqual({
      ok: false,
      code: 'TIMEOUT',
    });
  }, 15_000);
});
