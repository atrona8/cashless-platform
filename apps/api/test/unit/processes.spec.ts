import { Global, Module, type Type } from '@nestjs/common';
// Les cinq processus (mission bracelets-nfc, research R-01) : chacun démarre avec son rôle de base et ses seuls droits
// sur le service de clés ; aucun ne démarre en production avec un faux (NFR-010).
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { APP_CONFIG, vendorPinSettings } from '../../src/config/config';
import { PRODUCTION_ENABLED_SERVICES } from '../../src/external-services/production-enabled';
import { MailModule } from '../../src/operator-settings/mail/mail.module';
import { CUSTOMER_IDENTITY } from '../../src/customer-identity/customer-identity.port';
import { NO_OPERATOR, TenantTx } from '../../src/db/tenant-tx';
import { DEVICE_IDENTITY } from '../../src/device-identity/device-identity.port';
import { FakeKms } from '../../src/kms/fake-kms';
import { KMS_PROVIDER } from '../../src/kms/kms.module';
import {
  DATA_KEY_PORT,
  DECRYPT_PORT,
  KEY_ADMIN_PORT,
  MAC_PORT,
  SIGN_PORT,
} from '../../src/kms/kms.ports';
import { DEVICE_CA, TOKEN_SIGNER } from '../../src/security/port-tokens';
import { FakeInProductionError, UntriedInProductionError } from '../../src/kms/production-guard';
import { assertProcessIsSafe } from '../../src/processes/bootstrap';
import { KeyAdminProcessModule } from '../../src/processes/key-admin.module';
import { PersonalizationProcessModule } from '../../src/processes/personalization.module';
import { DenyUnmarkedRoutesGuard } from '../../src/processes/process-base';
import { PublicProcessModule } from '../../src/processes/public.module';
import { TagCheckProcessModule } from '../../src/processes/tag-check.module';
import { TagKeysProcessModule } from '../../src/processes/tag-keys.module';
import { VendorPinProcessModule } from '../../src/processes/vendor-pin.module';
import { WorkerRegistry } from '../../src/processes/worker';
import { createKeyProcess, createTestApp, type KeyProcessName } from '../support/app';
import { FakeIdp } from '../support/fake-idp';
import { makeAuthorityBundle, makeTokenJwks } from '../support/device-keys-fixtures';
import { DEVICE_PRODUCTION } from '../support/tls';

const PORTS = {
  mac: MAC_PORT,
  dataKey: DATA_KEY_PORT,
  decrypt: DECRYPT_PORT,
  keyAdmin: KEY_ADMIN_PORT,
} as const;
const RIGHTS: Record<KeyProcessName, Array<keyof typeof PORTS>> = {
  'tag-keys': ['decrypt'],
  personalization: ['mac', 'dataKey'],
  'tag-check': ['mac', 'decrypt'],
  'key-admin': ['keyAdmin'],
};
const DB_ROLE: Record<KeyProcessName, string> = {
  'tag-keys': 'cashless_tagkeys',
  personalization: 'cashless_perso',
  'tag-check': 'cashless_tagcheck',
  'key-admin': 'cashless_keyadmin',
};

function has(
  app: { get(token: symbol, options: { strict: boolean }): unknown },
  token: symbol,
): boolean {
  try {
    app.get(token, { strict: false });
    return true;
  } catch {
    return false;
  }
}

describe('processus des clés de bracelet', () => {
  let idp: FakeIdp;
  beforeAll(async () => {
    idp = await FakeIdp.create();
  });

  it.each(Object.keys(RIGHTS) as KeyProcessName[])(
    '%s : démarre sous son rôle de base, avec ses seuls droits de clé',
    async (name) => {
      const { app, kms, workers } = await createKeyProcess(
        name,
        name === 'personalization' ? { identity: idp } : {},
      );
      try {
        expect(kms).toBeInstanceOf(FakeKms);
        expect(workers).toBeInstanceOf(WorkerRegistry);
        for (const capability of Object.keys(PORTS) as Array<keyof typeof PORTS>) {
          expect([capability, has(app, PORTS[capability])]).toEqual([
            capability,
            RIGHTS[name].includes(capability),
          ]);
        }
        const tx = app.get(TenantTx, { strict: false });
        const role = await tx.unscoped(
          async (client) =>
            (
              await client.query<{ u: string; o: string }>(
                "SELECT session_user AS u, current_setting('app.operator_id') AS o",
              )
            ).rows[0]!,
        );
        expect(role).toEqual({ u: DB_ROLE[name], o: NO_OPERATOR });
        // Aucun processus des clés ne porte l'identité du festivalier ; seul celui des clés de bracelet porte celle du terminal.
        expect(has(app, CUSTOMER_IDENTITY)).toBe(false);
        expect(has(app, DEVICE_IDENTITY)).toBe(name === 'tag-keys');
      } finally {
        await app.close();
      }
    },
  );

  it('clés de bracelet et personnalisation : santé publique, toute autre route refusée ou inconnue', async () => {
    for (const name of ['tag-keys', 'personalization'] as const) {
      const { app } = await createKeyProcess(
        name,
        name === 'personalization' ? { identity: idp } : {},
      );
      try {
        expect((await request(app.getHttpServer()).get('/v1/health')).body).toEqual({
          status: 'ok',
          db: 'ok',
        });
        // Les routes de l'API publique n'existent pas dans ces processus.
        const res = await request(app.getHttpServer()).get('/v1/approval-requests');
        expect([401, 404]).toContain(res.status);
      } finally {
        await app.close();
      }
    }
  });

  it('refus par défaut : une route non marquée d’un processus sans garde des personnes répond 401', () => {
    const reflector = { getAllAndOverride: () => undefined };
    const guard = new DenyUnmarkedRoutesGuard(reflector as never);
    const context = { getType: () => 'http', getHandler: () => null, getClass: () => null };
    expect(() => guard.canActivate(context as never)).toThrow('UNAUTHENTICATED');
    expect(
      new DenyUnmarkedRoutesGuard({ getAllAndOverride: () => true } as never).canActivate(
        context as never,
      ),
    ).toBe(true);
  });
});

describe('API publique', () => {
  it('ne porte aucun port du service de clés ; porte les identités du terminal et du festivalier', async () => {
    const app = await createTestApp();
    try {
      for (const token of [KMS_PROVIDER, ...Object.values(PORTS)])
        expect(has(app, token)).toBe(false);
      expect([has(app, DEVICE_IDENTITY), has(app, CUSTOMER_IDENTITY)]).toEqual([true, true]);
      const tx = app.get(TenantTx, { strict: false });
      expect(
        await tx.unscoped(
          async (client) =>
            (await client.query<{ u: string }>('SELECT session_user AS u')).rows[0]!.u,
        ),
      ).toBe('cashless_app');
    } finally {
      await app.close();
    }
  });
});

describe('aucun faux en production (démarrage réel)', () => {
  const PRODUCTION = {
    NODE_ENV: 'production',
    // Mission W : WhatsApp réel (configuré) en production ; ce sont les faux SMS qui refusent ici.
    WHATSAPP_ACCESS_TOKEN: 'jeton-de-test',
    WHATSAPP_PHONE_NUMBER_ID: '109876543210987',
    WHATSAPP_OTP_TEMPLATE_NAME: 'cashless_code',
    DATABASE_URL_APP: 'postgres://cashless_app:s@127.0.0.1:1/c',
    DATABASE_URL_PLATFORM: 'postgres://cashless_platform:s@127.0.0.1:1/c',
    DATABASE_URL_TAGKEYS: 'postgres://cashless_tagkeys:s@127.0.0.1:1/c',
    DATABASE_URL_PERSO: 'postgres://cashless_perso:s@127.0.0.1:1/c',
    DATABASE_URL_TAGCHECK: 'postgres://cashless_tagcheck:s@127.0.0.1:1/c',
    DATABASE_URL_KEYADMIN: 'postgres://cashless_keyadmin:s@127.0.0.1:1/c',
    // Mission 11a, WP06 : processus `vendor-pin` (rôle cashless_pin, secret des PIN, clé d'appel).
    DATABASE_URL_PIN: 'postgres://cashless_pin:s@127.0.0.1:1/c',
    OIDC_ISSUER: 'https://id.example',
    OIDC_AUDIENCE: 'a',
    OIDC_APPROVAL_AUDIENCE: 'b',
    OIDC_JWKS_URI: 'https://id.example/jwks.json',
    CLAIM_CODE_HMAC_KEY: 'ab'.repeat(32),
    TAG_WRAPPING_KEY_REF: 'arn:aws:kms:eu-west-3:1:key/wrap',
    CLAIM_CODE_DOMAIN: 'pay.example.org',
    TRUST_PROXY_HOPS: '1',
    // Mission identite-enrolement-terminaux : réglages des terminaux obligatoires en production.
    ...DEVICE_PRODUCTION,
  };
  // Mission 12b-2 (WP06, retouche hors carte) : en production `DEVICE_KEYS` absent vaut `real`. Gabarits RÉELS (un
  // faisceau, un JWKS) et références fictives : sans eux, `DeviceKeysConfigError` (réglage illisible) masquerait la
  // cause que chaque cas de ce bloc nomme.
  let authorities: Awaited<ReturnType<typeof makeAuthorityBundle>>;
  let tokenKeys: Awaited<ReturnType<typeof makeTokenJwks>>;
  beforeAll(async () => {
    authorities = await makeAuthorityBundle(1);
    tokenKeys = await makeTokenJwks(1);
    Object.assign(PRODUCTION, {
      DEVICE_CA_CERT_FILE: authorities.file,
      DEVICE_CA_ACTIVE_CERT_SHA256: authorities.activeSha256,
      DEVICE_CA_KEY_REF: 'arn:aws:kms:eu-west-3:1:key/device-ca',
      DEVICE_TOKEN_PUBLIC_KEYS_FILE: tokenKeys.file,
      DEVICE_TOKEN_ACTIVE_KID: tokenKeys.activeKid,
      DEVICE_TOKEN_KEY_REF: 'arn:aws:kms:eu-west-3:1:key/device-token',
    });
  });
  afterAll(() => {
    authorities.dispose();
    tokenKeys.dispose();
  });
  const saved = { ...process.env };
  beforeEach(() => Object.assign(process.env, PRODUCTION));
  afterEach(() => {
    for (const key of Object.keys(PRODUCTION)) delete process.env[key];
    Object.assign(process.env, saved);
  });

  // Cause exacte du refus par processus : classe d'erreur, et l'élément fautif (faux nommé, ou service non essayé).
  it.each([
    // Mission 12b-2 : le signataire des jetons n'est plus un faux en production (`DEVICE_KEYS` vaut `real`, le faux est
    // refusé dès la configuration). Ancienne cause : « le signataire des jetons d'appareil est un faux » ; elle reste
    // prouvée par `production-guard.spec.ts`, `device-latency.spec.ts` et `device-keys/device-tokens` (fabriques).
    // Nouvelle cause du public : le premier faux que le graphe rencontre est celui des codes WhatsApp (préexistant).
    [
      'API publique',
      PublicProcessModule,
      FakeInProductionError,
      /l’envoi des codes par SMS \(principal\) est un faux/,
    ],
    // Nouvelle cause de `tag-keys` : il ne porte plus de signataire (il ne lit que le JWKS) ; ce qui le refuse est le
    // service de clés des bracelets réel, non listé. Le faux qu'il peut encore porter est prouvé juste après.
    ['clés de bracelet', TagKeysProcessModule, UntriedInProductionError, /kms n'a pas été essayé/],
    [
      'personnalisation',
      PersonalizationProcessModule,
      UntriedInProductionError,
      /kms n'a pas été essayé/,
    ],
    [
      'contrôle quotidien',
      TagCheckProcessModule,
      UntriedInProductionError,
      /kms n'a pas été essayé/,
    ],
    [
      'commande d’administration',
      KeyAdminProcessModule,
      UntriedInProductionError,
      /kms n'a pas été essayé/,
    ],
  ] as Array<[string, Type<unknown>, new (...a: never[]) => Error, RegExp]>)(
    '%s : refuse de démarrer en production, pour la cause attendue',
    async (_name, root, errorClass, culprit) => {
      // Mission 12b-1 : le service de clés non réglé vaut `real` en production, refusé tant que `kms` n'est pas dans la
      // liste des services essayés ; un processus sans KMS reste refusé pour son faux.
      const error = await Test.createTestingModule({ imports: [root] })
        .compile()
        .then(
          () => null,
          (e: unknown) => e as Error,
        );
      expect(error).toBeInstanceOf(errorClass);
      expect(error?.constructor).toBe(errorClass);
      expect(error?.message).toMatch(culprit);
    },
  );

  // Contradiction signalée (WP07, R-20/A5) : le processus public ne démarre pas en production, mais
  // à cause de l'identité du festivalier seule (préexistante) ; les ports PSP n'ajoutent aucun refus.
  it('API publique : la cause du refus en production n’est pas un faux PSP', async () => {
    const error = await Test.createTestingModule({ imports: [PublicProcessModule] })
      .compile()
      .then(
        () => null,
        (e: unknown) => e as Error,
      );
    expect(error).toBeInstanceOf(FakeInProductionError);
    expect(error?.message).not.toMatch(/adaptateurs PSP|coffre/);
  });

  // Mission 12b-2 (WP06) : `tag-keys` ne porte plus de signataire de jetons (il vérifie par le JWKS) ; le faux qu'il
  // peut encore porter en production, celui du service de clés des bracelets, reste refusé et nommé. Aucun port de
  // l'autorité ni du signataire n'existe dans ce processus.
  it('clés de bracelet : un faux service de clés qu’il porte fait refuser la production, nommé', async () => {
    const module = await Test.createTestingModule({ imports: [TagKeysProcessModule] })
      .overrideProvider(KMS_PROVIDER)
      .useValue(new FakeKms())
      .compile();
    try {
      expect(() => assertProcessIsSafe(module)).toThrow(FakeInProductionError);
      expect(() => assertProcessIsSafe(module)).toThrow(/service de clés/);
      expect(has(module, TOKEN_SIGNER)).toBe(false);
      expect(has(module, DEVICE_CA)).toBe(false);
      expect(has(module, SIGN_PORT)).toBe(false);
    } finally {
      await module.close();
    }
  });

  it.each([
    ['API publique', PublicProcessModule],
    ['clés de bracelet', TagKeysProcessModule],
    ['personnalisation', PersonalizationProcessModule],
    ['contrôle quotidien', TagCheckProcessModule],
    ['commande d’administration', KeyAdminProcessModule],
    ['PIN des vendeurs', VendorPinProcessModule],
  ])(
    '%s : refuse de démarrer en production sans TRUST_PROXY_HOPS (OP-N53)',
    async (_name, root) => {
      delete process.env.TRUST_PROXY_HOPS;
      await expect(Test.createTestingModule({ imports: [root] }).compile()).rejects.toThrow(
        /TRUST_PROXY_HOPS manquant/,
      );
    },
  );

  // RISK-3 (revue post-fusion de bracelets-nfc) : sans NODE_ENV, ou avec une valeur inconnue, les
  // faux et le secret de test restaient en service. Chaque processus refuse désormais de démarrer.
  it.each([
    ['API publique', PublicProcessModule, undefined],
    ['clés de bracelet', TagKeysProcessModule, 'prod'],
    ['personnalisation', PersonalizationProcessModule, 'staging'],
    ['contrôle quotidien', TagCheckProcessModule, undefined],
    ['commande d’administration', KeyAdminProcessModule, ''],
    ['PIN des vendeurs', VendorPinProcessModule, 'prod'],
  ])('%s : refuse de démarrer avec NODE_ENV absent ou inconnu (%p)', async (_name, root, value) => {
    if (value === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = value;
    await expect(Test.createTestingModule({ imports: [root] }).compile()).rejects.toThrow(
      /NODE_ENV (manquant|inconnu)/,
    );
  });

  // Mission 11a, WP06 (FR-005, C-006, C-008) : le processus `vendor-pin` ne démarre jamais sans son secret, sa
  // clé d'appel ni sa chaîne de base. Aucun faux de KMS ni de client n'existe dans ce processus : le test « un
  // faux en production » des autres processus ne s'y applique pas, la valeur de test du secret le remplace.
  describe('processus vendor-pin', () => {
    const compile = () => Test.createTestingModule({ imports: [VendorPinProcessModule] }).compile();

    it('contrôle : toutes les variables présentes, le module se compose', async () => {
      const module = await compile();
      await module.close();
    });

    it.each([
      ['VENDOR_PIN_SECRET absent', 'VENDOR_PIN_SECRET', /VENDOR_PIN_SECRET/],
      ['VENDOR_PIN_CALL_KEY absente', 'VENDOR_PIN_CALL_KEY', /VENDOR_PIN_CALL_KEY/],
      ['DATABASE_URL_PIN absente', 'DATABASE_URL_PIN', /DATABASE_URL_PIN/],
    ])('refuse de démarrer en production : %s', async (_name, variable, message) => {
      delete process.env[variable];
      await expect(compile()).rejects.toThrow(message);
    });

    it('refuse la valeur de test du secret des PIN en production', async () => {
      const testSecret = vendorPinSettings({ NODE_ENV: 'test' }).vendorPinSecret;
      process.env.VENDOR_PIN_SECRET = testSecret.toString('base64');
      await expect(compile()).rejects.toThrow(/VENDOR_PIN_SECRET/);
    });

    it('refuse une clé d’appel trop courte ou identique au secret des PIN', async () => {
      process.env.VENDOR_PIN_CALL_KEY = Buffer.alloc(16, 1).toString('base64');
      await expect(compile()).rejects.toThrow(/VENDOR_PIN_CALL_KEY/);
      process.env.VENDOR_PIN_CALL_KEY = process.env.VENDOR_PIN_SECRET;
      await expect(compile()).rejects.toThrow();
    });
  });

  it('la garde de démarrage refuse aussi un faux injecté autrement', () => {
    const app = {
      get: (token: unknown) => (token === KMS_PROVIDER ? new FakeKms() : { production: true }),
    };
    expect(() => assertProcessIsSafe(app as never)).toThrow(/service de clés/);
  });
});

// Mission 14f, WP05 (règle 2 du porteur) : l'envoi des e-mails d'essai suit la règle « aucun faux en production » ;
// le vrai n'est pas admis non plus tant que `mail.smtp` n'a pas d'essai consigné (liste vide).
describe('envoi des e-mails d’essai (mail.smtp) en production', () => {
  // `APP_CONFIG` est global dans l'application : un module global équivalent le fournit à `MailModule`.
  const moduleFor = (production: boolean, mailSmtpReal: boolean) => {
    @Global()
    @Module({
      providers: [{ provide: APP_CONFIG, useValue: { production, mailSmtpReal } }],
      exports: [APP_CONFIG],
    })
    class ConfigStub {}
    return Test.createTestingModule({ imports: [ConfigStub, MailModule] }).compile();
  };

  it('le faux est refusé en production, nommé', async () => {
    const module = await moduleFor(true, false);
    try {
      expect(() => assertProcessIsSafe(module)).toThrow(FakeInProductionError);
      expect(() => assertProcessIsSafe(module)).toThrow(/l’envoi des e-mails d’essai est un faux/);
    } finally {
      await module.close();
    }
  });

  it('le réel est refusé en production tant que mail.smtp n’a pas d’essai consigné', async () => {
    expect(PRODUCTION_ENABLED_SERVICES).not.toContain('mail.smtp');
    const module = await moduleFor(true, true);
    try {
      expect(() => assertProcessIsSafe(module)).toThrow(UntriedInProductionError);
      expect(() => assertProcessIsSafe(module)).toThrow(/mail\.smtp n'a pas été essayé/);
    } finally {
      await module.close();
    }
  });

  it('hors production : le faux (défaut) et le réel (MAIL_SMTP_REAL=1) démarrent', async () => {
    for (const real of [false, true]) {
      const module = await moduleFor(false, real);
      try {
        expect(() => assertProcessIsSafe(module)).not.toThrow();
      } finally {
        await module.close();
      }
    }
  });
});
