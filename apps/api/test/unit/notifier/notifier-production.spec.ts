// Aucun faux en production pour le processus notifier et la maintenance (règle 2 ; mission 14m, WP07) : UN cas par
// faux (SMS du prestataire, horloge des rappels, e-mails), la chaîne et le rôle de base du notifier.
import 'reflect-metadata';
import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { APP_CONFIG, loadConfig } from '../../../src/config/config';
import { NOTIFIER_POOL, notifierDatabaseUrl } from '../../../src/db/notifier-db.module';
import { assertNotifierRole, NotifierRoleError } from '../../../src/db/notifier-role-guard';
import { EXTERNAL_SERVICES } from '../../../src/external-services/services';
import { PRODUCTION_ENABLED_SERVICES } from '../../../src/external-services/production-enabled';
import {
  assertNoFakeInProduction,
  FakeInProductionError,
  UntriedInProductionError,
} from '../../../src/kms/production-guard';
import { NotifierModule } from '../../../src/notifier/notifier.module';
import {
  FakeReminderClock,
  REMINDER_CLOCK,
  reminderClockProvider,
  SystemReminderClock,
} from '../../../src/notifications/reminder-clock.port';
import { assertProcessIsSafe } from '../../../src/processes/bootstrap';
import { WorkerRegistry } from '../../../src/processes/worker';
import {
  DisabledPushSender,
  FakePushSender,
  PUSH_SENDER,
  PUSH_SERVICE,
} from '../../../src/notifier/push-sender.port';
import {
  FakePlatformSmsSender,
  FakeSmsSender,
} from '../../../src/operator-settings/sms/fake-sms-sender';
import {
  PLATFORM_SMS_SENDER,
  SMS_SENDER,
  type SmsSender,
} from '../../../src/operator-settings/sms/sms-sender.port';

const stubFor = (production: boolean, mailSmtpReal = false) => {
  @Global()
  @Module({
    providers: [
      { provide: APP_CONFIG, useValue: { ...loadConfig(), production, mailSmtpReal } },
      { provide: NOTIFIER_POOL, useValue: { query: jest.fn() } },
      WorkerRegistry,
    ],
    exports: [APP_CONFIG, NOTIFIER_POOL, WorkerRegistry],
  })
  class Stub {}
  return Stub;
};

describe('processus notifier : aucun faux en production', () => {
  it('le faux d’envoi des SMS du prestataire est refusé, nommé', async () => {
    const module = await Test.createTestingModule({
      imports: [stubFor(true, true), NotifierModule],
    }).compile();
    try {
      expect(() => assertProcessIsSafe(module)).toThrow(FakeInProductionError);
      expect(() => assertProcessIsSafe(module)).toThrow(/l’envoi des SMS du prestataire/);
      expect(() => assertProcessIsSafe(module)).toThrow(/l’envoi des SMS de la plateforme/);
    } finally {
      await module.close();
    }
  });

  it('le faux d’envoi des alertes du téléphone est refusé, nommé (mission RE)', async () => {
    const module = await Test.createTestingModule({
      imports: [stubFor(true, true), NotifierModule],
    })
      .overrideProvider(PUSH_SENDER)
      .useValue(new FakePushSender())
      .compile();
    try {
      expect(() => assertProcessIsSafe(module)).toThrow(/l’envoi des alertes du téléphone/);
    } finally {
      await module.close();
    }
  });

  it('l’adaptateur réel non essayé est refusé ; sans clés, l’envoi est éteint, pas simulé', async () => {
    const real = await Test.createTestingModule({
      imports: [stubFor(true, true)],
      providers: [{ provide: PUSH_SENDER, useValue: { isFake: false, service: PUSH_SERVICE } }],
    }).compile();
    const off = await Test.createTestingModule({
      imports: [stubFor(true, true)],
      providers: [{ provide: PUSH_SENDER, useValue: new DisabledPushSender() }],
    }).compile();
    try {
      expect(() => assertProcessIsSafe(real)).toThrow(UntriedInProductionError);
      expect(EXTERNAL_SERVICES).toContain(PUSH_SERVICE);
      expect(PRODUCTION_ENABLED_SERVICES).not.toContain(PUSH_SERVICE);
      expect(() => assertProcessIsSafe(off)).not.toThrow();
    } finally {
      await real.close();
      await off.close();
    }
  });

  it('le faux d’envoi des e-mails du notifier est refusé, nommé', async () => {
    const module = await Test.createTestingModule({
      imports: [stubFor(true, false), NotifierModule],
    }).compile();
    try {
      expect(() => assertProcessIsSafe(module)).toThrow(/l’envoi des e-mails d’essai/);
    } finally {
      await module.close();
    }
  });

  it('hors production, le notifier compose avec ses faux', async () => {
    const module = await Test.createTestingModule({
      imports: [stubFor(false), NotifierModule],
    }).compile();
    try {
      expect(() => assertProcessIsSafe(module)).not.toThrow();
    } finally {
      await module.close();
    }
  });

  it('l’horloge des rappels fausse est refusée, nommée ; l’horloge réelle passe', async () => {
    const fake = await Test.createTestingModule({
      imports: [stubFor(true)],
      providers: [{ provide: REMINDER_CLOCK, useValue: new FakeReminderClock(new Date()) }],
    }).compile();
    try {
      expect(() => assertProcessIsSafe(fake)).toThrow(FakeInProductionError);
      expect(() => assertProcessIsSafe(fake)).toThrow(/l’horloge des rappels est un faux/);
    } finally {
      await fake.close();
    }
    const real = await Test.createTestingModule({
      imports: [stubFor(true)],
      providers: [{ provide: REMINDER_CLOCK, useValue: new SystemReminderClock() }],
    }).compile();
    try {
      expect(() => assertProcessIsSafe(real)).not.toThrow();
    } finally {
      await real.close();
    }
  });

  it('REMINDER_CLOCK_FAKE_AT dans l’environnement de production fait refuser le démarrage', async () => {
    process.env.REMINDER_CLOCK_FAKE_AT = '2031-01-01T00:00:00Z';
    try {
      const module = await Test.createTestingModule({
        imports: [stubFor(true)],
        providers: [reminderClockProvider],
      }).compile();
      try {
        expect(() => assertProcessIsSafe(module)).toThrow(/l’horloge des rappels est un faux/);
      } finally {
        await module.close();
      }
    } finally {
      delete process.env.REMINDER_CLOCK_FAKE_AT;
    }
  });

  it('le faux d’envoi des SMS du prestataire (FakeSmsSender) est refusé en production, nommé', async () => {
    const module = await Test.createTestingModule({
      imports: [stubFor(true)],
      providers: [{ provide: SMS_SENDER, useValue: new FakeSmsSender() }],
    }).compile();
    try {
      expect(() => assertProcessIsSafe(module)).toThrow(FakeInProductionError);
      expect(() => assertProcessIsSafe(module)).toThrow(/l’envoi des SMS du prestataire/);
    } finally {
      await module.close();
    }
  });

  it('le faux du compte SMS de la plateforme est refusé seul, nommé (mission AL, WP13)', async () => {
    const module = await Test.createTestingModule({
      imports: [stubFor(true)],
      providers: [{ provide: PLATFORM_SMS_SENDER, useValue: new FakePlatformSmsSender() }],
    }).compile();
    try {
      expect(() => assertProcessIsSafe(module)).toThrow(/l’envoi des SMS de la plateforme/);
    } finally {
      await module.close();
    }
  });

  it('un adaptateur SMS réel est refusé tant que sms.operator n’a pas d’essai consigné', () => {
    expect(EXTERNAL_SERVICES).toContain('sms.operator');
    expect(PRODUCTION_ENABLED_SERVICES).not.toContain('sms.operator');
    const real: SmsSender = { isFake: false, service: 'sms.operator', send: jest.fn() };
    expect(() => assertNoFakeInProduction(true, { [String(SMS_SENDER)]: real })).toThrow(
      UntriedInProductionError,
    );
  });
});

describe('connexion du notifier', () => {
  it('chaîne obligatoire en production, défaut local sinon, jamais celle d’un autre rôle', () => {
    expect(() => notifierDatabaseUrl({}, true)).toThrow(/DATABASE_URL_NOTIFIER manquant/);
    expect(notifierDatabaseUrl({}, false)).toContain('cashless_notifier');
    expect(
      notifierDatabaseUrl(
        { DATABASE_URL_NOTIFIER: 'postgres://x', DATABASE_URL_APP: 'postgres://app' },
        true,
      ),
    ).toBe('postgres://x');
  });

  it('en production, le rôle est contrôlé ; hors production, aucun contrôle', async () => {
    const pool = (row: object | undefined) => ({
      query: jest.fn().mockResolvedValue({ rows: row ? [row] : [] }),
    });
    const ok = {
      who: 'n',
      is_super: false,
      bypass_rls: false,
      owns_database: false,
      is_notifier_member: true,
    };
    await expect(assertNotifierRole(pool(ok), true)).resolves.toBeUndefined();
    for (const bad of [
      { ...ok, is_super: true },
      { ...ok, bypass_rls: true },
      { ...ok, owns_database: true },
      { ...ok, is_notifier_member: false },
      undefined,
    ])
      await expect(assertNotifierRole(pool(bad), true)).rejects.toBeInstanceOf(NotifierRoleError);
    const untouched = pool(undefined);
    await assertNotifierRole(untouched, false);
    expect(untouched.query).not.toHaveBeenCalled();
  });
});
