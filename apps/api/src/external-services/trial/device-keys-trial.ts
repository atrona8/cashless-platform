// Parcours d'essai de l'autorité des terminaux (`device-ca`) et du signataire des jetons d'appareil
// (`device-token-signer`), mission 12b-2 (FR-010, NFR-005). Les deux services sont construits par les MÊMES modules
// que le processus public (`DeviceCaModule`, `DeviceTokenSigningModule`, donc `DeviceKeysModule` et son contrôle de
// démarrage), réglage `real`, hors production, dans un contexte Nest qui n'injecte que `DEVICE_CA`, `TOKEN_SIGNER` et
// `DEVICE_SIGNING_KEYS` : ce fichier ne nomme aucune fabrique du signataire lié (borne C-006, décision A du porteur :
// pas d'exemption). Il crée deux clés de TEST `ECC_NIST_P256` par le port d'administration (modèle `runKmsTrial`), en
// fait le matériel public (certificat d'autorité auto-signé, JWKS) dans un dossier temporaire privé, puis désactive les
// deux clés dans un `finally`. Aucune clé privée n'existe ici : elles restent dans KMS ; le matériel écrit est public.
// Le compte rendu ne porte que des étapes et deux repères TRONQUÉS à 16 caractères (`Recorder.note`) ; les valeurs
// entières vont dans `ctx.seen`, que `main.ts` refuse de laisser sortir.
import 'reflect-metadata';
import { createHash, randomBytes, webcrypto } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  Module,
  type DynamicModule,
  type INestApplicationContext,
  type Type,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as x509 from '@peculiar/x509';
import { calculateJwkThumbprint, compactVerify, exportJWK, importJWK } from 'jose';
import { createPublicKey } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '../../config/config';
import {
  createSelfSignedAuthority,
  DEVICE_CA,
  type DeviceCaPort,
} from '../../device-ca/device-ca.port';
import { DeviceCaModule } from '../../device-ca/device-ca.module';
import { DeviceTokenSigningModule } from '../../device-tokens/device-token-signing.module';
import { TOKEN_SIGNER, type TokenSignerPort } from '../../device-tokens/token-signer.port';
import { DEVICE_SIGNING_KEYS, type DeviceSigningKeys } from '../../device-keys/device-signing-keys';
import { createKms } from '../../kms/kms.module';
import type { KeyAdminPort, SignPort } from '../../kms/kms.ports';
import type { TrialContext } from './context';
import { Recorder, StepFailure } from './report';

type Ports = KeyAdminPort & SignPort;
type DeviceKeysService = 'device-ca' | 'device-token-signer';

const DAY_MS = 86_400_000;

/** Fournit `APP_CONFIG` (réglages de l'essai) à tout le contexte, comme le fait le module de base de données. */
@Module({})
class TrialConfigModule {
  static forConfig(config: AppConfig): DynamicModule {
    return {
      module: TrialConfigModule,
      global: true,
      providers: [{ provide: APP_CONFIG, useValue: config }],
      exports: [APP_CONFIG],
    };
  }
}

@Module({})
class TrialRootModule {
  static of(config: AppConfig, service: Type<unknown>): DynamicModule {
    return { module: TrialRootModule, imports: [TrialConfigModule.forConfig(config), service] };
  }
}

interface PublicMaterial {
  config: AppConfig;
  authority: x509.X509Certificate;
  jwk: Awaited<ReturnType<typeof exportJWK>>;
}

export async function runDeviceKeysTrial(
  ctx: TrialContext,
  service: DeviceKeysService,
): Promise<Recorder> {
  const rec = new Recorder(null, ctx.clock);
  const dir = mkdtempSync(join(tmpdir(), 'cashless-essai-cles-'));
  const created: string[] = [];
  let app: INestApplicationContext | undefined;
  let ports: Ports | undefined;
  try {
    ports = await rec.run(
      'construction',
      async () => createKms(ctx.config, ['keyAdmin', 'sign']) as Ports,
    );
    const create = async (): Promise<string> => {
      const ref = await ports!.createKey('ECC_NIST_P256');
      created.push(ref);
      ctx.seen.push(ref);
      return ref;
    };
    const caRef = await rec.run('creation-cle-autorite', create, ['construction']);
    const tokenRef = await rec.run('creation-cle-jetons', create, ['construction']);

    const material = await rec.run(
      'materiel-public',
      () => publicMaterial(ctx, rec, ports!, dir, caRef!, tokenRef!),
      ['creation-cle-autorite', 'creation-cle-jetons'],
    );

    const module = service === 'device-ca' ? DeviceCaModule : DeviceTokenSigningModule;
    app = await rec.run(
      'construction-service',
      async () => {
        const context = await NestFactory.createApplicationContext(
          TrialRootModule.of(material!.config, module),
          { logger: false },
        );
        await context.init();
        return context;
      },
      ['materiel-public'],
    );

    await rec.run(
      'concordance',
      async () => {
        const keys = app!.get<DeviceSigningKeys>(DEVICE_SIGNING_KEYS, { strict: false });
        if (keys.status() !== 'READY') throw new StepFailure('etat-non-pret');
        const ca = await keys.activePublicKey('ca');
        if (!ca.equals(Buffer.from(material!.authority.publicKey.rawData)))
          throw new StepFailure('autorite-discordante');
        const token = await keys.activePublicKey('token');
        const expected = createPublicKey({ key: material!.jwk as never, format: 'jwk' }).export({
          type: 'spki',
          format: 'der',
        });
        if (!token.equals(expected)) throw new StepFailure('jeton-discordant');
      },
      ['construction-service'],
    );

    if (service === 'device-ca') await deviceCaSteps(ctx, rec, app!, material);
    else await tokenSignerSteps(ctx, rec, app!, material);
  } finally {
    // Les clés de test créées sont désactivées même si une étape a échoué ; le contexte et le dossier sont libérés.
    await app?.close().catch(() => undefined);
    rmSync(dir, { recursive: true, force: true });
    await rec.run('desactivation-cle', async () => {
      if (ports === undefined) return;
      let failed = false;
      for (const ref of created) {
        try {
          await ports.disableKey(ref);
        } catch {
          failed = true;
        }
      }
      if (failed) throw new StepFailure('cle-restee-active');
    });
  }
  return rec;
}

/** Certificat d'autorité auto-signé par la clé KMS d'essai, JWKS de la clé des jetons, réglages `real` de l'essai. */
async function publicMaterial(
  ctx: TrialContext,
  rec: Recorder,
  ports: Ports,
  dir: string,
  caRef: string,
  tokenRef: string,
): Promise<PublicMaterial> {
  const now = new Date(ctx.clock());
  const caSpki = await ports.publicKey(caRef);
  const authority = await createSelfSignedAuthority(
    (tbs) => ports.sign(caRef, tbs),
    caSpki,
    'Autorite essai cashless',
    new Date(now.getTime() + 2 * DAY_MS),
    now,
  );
  const sha256 = createHash('sha256').update(Buffer.from(authority.rawData)).digest('hex');
  const certFile = join(dir, 'autorite.pem');
  writeFileSync(certFile, authority.toString('pem'), { mode: 0o600 });

  const tokenSpki = await ports.publicKey(tokenRef);
  const publicJwk = await exportJWK(
    createPublicKey({ key: tokenSpki, format: 'der', type: 'spki' }),
  );
  const kid = await calculateJwkThumbprint(publicJwk);
  const jwk = { ...publicJwk, kid, alg: 'ES256' };
  const jwksFile = join(dir, 'jetons.jwks.json');
  writeFileSync(jwksFile, JSON.stringify({ keys: [jwk] }), { mode: 0o600 });

  ctx.seen.push(sha256, kid);
  rec.note('certificat-sha256', sha256);
  rec.note('kid', kid);
  const config: AppConfig = {
    ...ctx.config,
    production: false,
    externalModes: { ...ctx.config.externalModes, deviceKeys: 'real' },
    deviceCaCertFile: certFile,
    deviceCaFakeKeyFile: null,
    deviceCaActiveCertSha256: sha256,
    deviceCaKeyRef: caRef,
    deviceTokenPublicKeysFile: jwksFile,
    deviceTokenActiveKid: kid,
    deviceTokenKeyRef: tokenRef,
  };
  return { config, authority, jwk };
}

async function deviceCaSteps(
  ctx: TrialContext,
  rec: Recorder,
  app: INestApplicationContext,
  material: PublicMaterial | undefined,
): Promise<void> {
  const issued = await rec.run(
    'emission',
    async () => {
      const ca = app.get<DeviceCaPort>(DEVICE_CA, { strict: false });
      if (ca.isFake !== false || ca.service !== 'device-ca')
        throw new StepFailure('faux-ou-sans-nom');
      // Clé jetable du terminal : en mémoire, jamais écrite (WebCrypto non extractible).
      const keys = await webcrypto.subtle.generateKey(
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['sign', 'verify'],
      );
      const csr = await x509.Pkcs10CertificateRequestGenerator.create({
        name: 'CN=essai',
        keys,
        signingAlgorithm: { name: 'ECDSA', hash: 'SHA-256' },
      });
      const notAfter = new Date(ctx.clock() + DAY_MS);
      const id = `essai-${randomBytes(4).toString('hex')}`;
      return ca.issue(csr as never, { deviceId: id, operatorId: id }, notAfter);
    },
    ['concordance'],
  );
  await rec.run(
    'verification',
    async () => {
      const cert = new x509.X509Certificate(issued!.pem);
      const valid = await cert.verify({ publicKey: material!.authority, signatureOnly: true });
      if (!valid) throw new StepFailure('signature-invalide');
      if (cert.issuer !== material!.authority.subject) throw new StepFailure('emetteur-different');
      if (cert.notAfter.getTime() > material!.authority.notAfter.getTime())
        throw new StepFailure('echeance-au-dela');
      // Un autre certificat d'autorité ne doit pas le valider (le contrôle n'est pas vide de sens).
      const other = new x509.X509Certificate(cert.toString('pem'));
      if (await other.verify({ publicKey: other, signatureOnly: true }))
        throw new StepFailure('accepte-a-tort');
    },
    ['emission'],
  );
}

async function tokenSignerSteps(
  ctx: TrialContext,
  rec: Recorder,
  app: INestApplicationContext,
  material: PublicMaterial | undefined,
): Promise<void> {
  const token = await rec.run(
    'signature',
    async () => {
      const signer = app.get<TokenSignerPort>(TOKEN_SIGNER, { strict: false });
      if (signer.isFake !== false || signer.service !== 'device-token-signer')
        throw new StepFailure('faux-ou-sans-nom');
      const iat = Math.floor(ctx.clock() / 1000);
      const jwt = await signer.sign({ sub: 'essai', iat, exp: iat + 60 });
      ctx.seen.push(jwt);
      return jwt;
    },
    ['concordance'],
  );
  await rec.run(
    'verification',
    async () => {
      const key = await importJWK(material!.jwk, 'ES256');
      await compactVerify(token!, key, { algorithms: ['ES256'] });
    },
    ['signature'],
  );
  await rec.run(
    'rejet-altere',
    async () => {
      const [header, payload, signature] = token!.split('.') as [string, string, string];
      const raw = Buffer.from(signature, 'base64url');
      raw[0] = raw[0]! ^ 0xff;
      const altered = `${header}.${payload}.${raw.toString('base64url')}`;
      const key = await importJWK(material!.jwk, 'ES256');
      try {
        await compactVerify(altered, key, { algorithms: ['ES256'] });
      } catch {
        return;
      }
      throw new StepFailure('altere-accepte');
    },
    ['verification'],
  );
}
