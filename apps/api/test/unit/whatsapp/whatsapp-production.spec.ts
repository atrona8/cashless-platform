// Garde de production de WhatsApp (mission W ; CLAUDE.md règles 2 et 3) : aucun faux en production, l'adaptateur réel
// refusé tant que `whatsapp` n'est pas dans `PRODUCTION_ENABLED_SERVICES` (liste vide), configuration refusée si elle
// affaiblit la sécurité (http hors machine locale, secrets visibles).
import 'reflect-metadata';
import { DEVICE_PRODUCTION } from '../../support/tls';
import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { inspect } from 'node:util';
import { APP_CONFIG, loadConfig } from '../../../src/config/config';
import { NOTIFIER_POOL } from '../../../src/db/notifier-db.module';
import {
  createWhatsAppProvider,
  FakeWhatsAppProvider,
} from '../../../src/customer-auth/otp-providers';
import { PRODUCTION_ENABLED_SERVICES } from '../../../src/external-services/production-enabled';
import { EXTERNAL_SERVICES } from '../../../src/external-services/services';
import {
  assertNoFakeInProduction,
  FakeInProductionError,
  UntriedInProductionError,
} from '../../../src/kms/production-guard';
import { NotifierModule } from '../../../src/notifier/notifier.module';
import { MAIL_SENDER } from '../../../src/operator-settings/mail/mail-sender.port';
import {
  PLATFORM_SMS_SENDER,
  SMS_SENDER,
} from '../../../src/operator-settings/sms/sms-sender.port';
import { assertProcessIsSafe } from '../../../src/processes/bootstrap';
import { WorkerRegistry } from '../../../src/processes/worker';
import { WhatsAppCloudClient } from '../../../src/whatsapp/whatsapp-client';
import { WhatsAppDeliveryBus } from '../../../src/whatsapp/whatsapp-delivery-bus';
import {
  FakeWhatsAppNotificationSender,
  RealWhatsAppNotificationSender,
} from '../../../src/whatsapp/whatsapp-notification-sender';
import { RealWhatsAppOtpProvider } from '../../../src/whatsapp/whatsapp-otp-provider';
import { createWhatsAppNotifier } from '../../../src/whatsapp/whatsapp.module';
import {
  META_TEST_APP_SECRET,
  META_TEST_TOKEN,
  META_TEST_VERIFY_TOKEN,
} from '../../support/fake-servers/meta-whatsapp';

const REAL_ENV = {
  WHATSAPP_ACCESS_TOKEN: META_TEST_TOKEN,
  WHATSAPP_PHONE_NUMBER_ID: '109876543210987',
  WHATSAPP_APP_SECRET: META_TEST_APP_SECRET,
  WHATSAPP_VERIFY_TOKEN: META_TEST_VERIFY_TOKEN,
  WHATSAPP_OTP_TEMPLATE_NAME: 'cashless_code',
  WHATSAPP_NOTIFY_TEMPLATE_NAME: 'cashless_rappel',
};
// Environnement de production complet (même base que `test/unit/config.spec.ts`).
const PRODUCTION = {
  NODE_ENV: 'production',
  DATABASE_URL_APP: 'postgres://cashless_app:secret@db.internal:5432/cashless',
  DATABASE_URL_PLATFORM: 'postgres://cashless_platform:secret@db.internal:5432/cashless',
  OIDC_ISSUER: 'https://id.cashless.example',
  OIDC_AUDIENCE: 'cashless-api',
  OIDC_APPROVAL_AUDIENCE: 'cashless-approval',
  OIDC_JWKS_URI: 'https://id.cashless.example/.well-known/jwks.json',
  CLAIM_CODE_HMAC_KEY: 'ab'.repeat(32),
  TAG_WRAPPING_KEY_REF: 'arn:aws:kms:eu-west-3:1:key/wrap',
  CLAIM_CODE_DOMAIN: 'pay.example.org',
  TRUST_PROXY_HOPS: '1',
  ...DEVICE_PRODUCTION,
};
const local = (extra: NodeJS.ProcessEnv = {}) => loadConfig({ NODE_ENV: 'test', ...extra });

describe('configuration WhatsApp', () => {
  it('hors production : faux par défaut ; WHATSAPP=real accepté ; secrets absents = null', () => {
    const config = local();
    expect(config.externalModes.whatsapp).toBe('fake');
    expect(config.whatsapp).toMatchObject({
      accessToken: null,
      appSecret: null,
      apiVersion: 'v20.0',
      apiBase: 'https://graph.facebook.com',
    });
    expect(local({ WHATSAPP: 'real' }).externalModes.whatsapp).toBe('real');
  });

  it('en production : `fake` posé refusé au chargement ; absent = real', () => {
    expect(loadConfig(PRODUCTION).externalModes.whatsapp).toBe('real');
    expect(() => loadConfig({ ...PRODUCTION, WHATSAPP: 'fake' })).toThrow(/WHATSAPP.*fake/);
    expect(() => loadConfig({ ...PRODUCTION, WHATSAPP: 'oui' })).toThrow(/WHATSAPP/);
    expect(() => loadConfig({ ...PRODUCTION, WHATSAPP_API_BASE: 'http://127.0.0.1:9' })).toThrow(
      /WHATSAPP_API_BASE/,
    );
  });

  it('adresse de base : http refusé hors machine locale et en production ; version, modèle et langue contrôlés', () => {
    expect(() => local({ WHATSAPP_API_BASE: 'http://graph.exemple.com' })).toThrow(
      /WHATSAPP_API_BASE/,
    );
    expect(() => local({ WHATSAPP_API_BASE: 'https://u:p@graph.exemple.com' })).toThrow(
      /WHATSAPP_API_BASE/,
    );
    expect(local({ WHATSAPP_API_BASE: 'http://127.0.0.1:9' }).whatsapp.apiBase).toBe(
      'http://127.0.0.1:9',
    );
    expect(() => local({ WHATSAPP_API_VERSION: 'latest' })).toThrow(/WHATSAPP_API_VERSION/);
    expect(() => local({ WHATSAPP_OTP_TEMPLATE_NAME: 'Nom Invalide' })).toThrow(/TEMPLATE_NAME/);
    expect(() => local({ WHATSAPP_NOTIFY_TEMPLATE_LANG: 'français' })).toThrow(/TEMPLATE_LANG/);
    expect(() => local({ WHATSAPP_PHONE_NUMBER_ID: 'abc' })).toThrow(/WHATSAPP_PHONE_NUMBER_ID/);
  });

  it('les secrets ne s’affichent jamais (JSON, inspect, chaîne)', () => {
    const { whatsapp } = local(REAL_ENV);
    const shown = [
      JSON.stringify(whatsapp),
      inspect(whatsapp, { depth: 4 }),
      String(whatsapp.accessToken),
    ].join(' ');
    for (const secret of [META_TEST_TOKEN, META_TEST_APP_SECRET, META_TEST_VERIFY_TOKEN])
      expect(shown).not.toContain(secret);
    expect(whatsapp.accessToken!.reveal()).toBe(META_TEST_TOKEN);
  });
});

describe('garde de production : codes du festivalier', () => {
  const real = (production: boolean) => {
    const config = local({ ...REAL_ENV, WHATSAPP: 'real' });
    return createWhatsAppProvider(
      { ...config, production },
      new WhatsAppCloudClient(config.whatsapp),
      new WhatsAppDeliveryBus(),
    );
  };

  it('faux en production : construction refusée ; hors production : faux sans réglage, réel avec WHATSAPP=real', () => {
    const config = local();
    expect(() => createWhatsAppProvider({ ...config, production: true })).toThrow(
      FakeInProductionError,
    );
    expect(createWhatsAppProvider(config)).toBeInstanceOf(FakeWhatsAppProvider);
    expect(real(false)).toBeInstanceOf(RealWhatsAppOtpProvider);
  });

  it('le réel est refusé en production tant que `whatsapp` n’est pas listé, et accepté une fois listé', () => {
    const provider = real(true);
    expect(provider.isFake).toBe(false);
    expect(() => assertNoFakeInProduction(true, { x: provider })).toThrow(UntriedInProductionError);
    expect(() => assertNoFakeInProduction(true, { x: provider }, ['whatsapp'])).not.toThrow();
    expect(() => assertNoFakeInProduction(false, { x: provider })).not.toThrow();
  });
});

describe('garde de production : notifications', () => {
  it('borne : `whatsapp` est un service nommé, absent de PRODUCTION_ENABLED_SERVICES (essai réel non consigné)', () => {
    expect(EXTERNAL_SERVICES).toContain('whatsapp');
    expect(PRODUCTION_ENABLED_SERVICES as readonly string[]).not.toContain('whatsapp');
  });

  const stub = (production: boolean, whatsapp: 'fake' | 'real') => {
    const base = local(whatsapp === 'real' ? { ...REAL_ENV, WHATSAPP: 'real' } : {});
    @Global()
    @Module({
      providers: [
        {
          provide: APP_CONFIG,
          useValue: { ...base, production, externalModes: { ...base.externalModes, whatsapp } },
        },
        { provide: NOTIFIER_POOL, useValue: { query: jest.fn() } },
        // Autres services du processus : ni faux ni réels non essayés, pour isoler WhatsApp.
        { provide: MAIL_SENDER, useValue: {} },
        { provide: SMS_SENDER, useValue: {} },
        WorkerRegistry,
      ],
      exports: [APP_CONFIG, NOTIFIER_POOL, WorkerRegistry, MAIL_SENDER, SMS_SENDER],
    })
    class Stub {}
    return Stub;
  };
  const compile = (production: boolean, whatsapp: 'fake' | 'real') =>
    Test.createTestingModule({ imports: [stub(production, whatsapp), NotifierModule] })
      .overrideProvider(MAIL_SENDER)
      .useValue({})
      .overrideProvider(SMS_SENDER)
      .useValue({})
      // Le faux SMS de la plateforme (WP13) est refusé à part (`notifier-production.spec.ts`) : ici, WhatsApp seul.
      .overrideProvider(PLATFORM_SMS_SENDER)
      .useValue({})
      .compile();

  it('le faux d’envoi WhatsApp du notifier est refusé en production, nommé', async () => {
    const module = await compile(true, 'fake');
    try {
      expect(() => assertProcessIsSafe(module)).toThrow(FakeInProductionError);
      expect(() => assertProcessIsSafe(module)).toThrow(
        /l’envoi des notifications par WhatsApp est un faux/,
      );
    } finally {
      await module.close();
    }
  });

  it('le réel est refusé en production sans essai consigné (UntriedInProductionError : whatsapp)', async () => {
    const module = await compile(true, 'real');
    try {
      expect(() => assertProcessIsSafe(module)).toThrow(UntriedInProductionError);
      expect(() => assertProcessIsSafe(module)).toThrow(/whatsapp/);
    } finally {
      await module.close();
    }
  });

  it('hors production : faux ou réel passent la garde', async () => {
    for (const mode of ['fake', 'real'] as const) {
      const module = await compile(false, mode);
      try {
        expect(() => assertProcessIsSafe(module)).not.toThrow();
      } finally {
        await module.close();
      }
    }
  });

  it('fabrique : réel selon le mode, faux sinon ; le faux n’est jamais « configuré » sans réglage', () => {
    const config = local({ ...REAL_ENV, WHATSAPP: 'real' });
    const client = new WhatsAppCloudClient(config.whatsapp);
    expect(createWhatsAppNotifier(config, client)).toBeInstanceOf(RealWhatsAppNotificationSender);
    expect(createWhatsAppNotifier(local(), client)).toBeInstanceOf(FakeWhatsAppNotificationSender);
    const unconfigured = local({ WHATSAPP: 'real' });
    expect(
      createWhatsAppNotifier(
        unconfigured,
        new WhatsAppCloudClient(unconfigured.whatsapp),
      ).isConfigured(),
    ).toBe(false);
  });
});
