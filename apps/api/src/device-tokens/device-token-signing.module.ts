// Signature des jetons d'appareil (mission 12b-2, écart C-006) : module GLOBAL fournissant `TOKEN_SIGNER`, importé par
// `processes/public.module.ts` et par nul autre (test de portée d'import). Il importe `DeviceKeysModule` pour le
// signataire lié aux deux seules clés configurées : c'est le seul chemin du processus public vers KMS. Ce fichier
// n'atteint ni `KmsModule`, ni `SIGN_PORT`, ni `KMS_PROVIDER`, et ne nomme aucune fabrique du signataire lié : il ne
// reçoit que `DEVICE_SIGNING_KEYS`.
//
// Garde de production, dans la fabrique donc AVANT le contrôle de démarrage de `DeviceKeysModule` (`onModuleInit`,
// qui seul appelle KMS) : faux, toujours refusé ; réel hors `PRODUCTION_ENABLED_SERVICES`, refusé.
import { Global, Module, type Provider } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config';
import { DeviceKeysModule } from '../device-keys/device-keys.module';
import { DEVICE_SIGNING_KEYS, type DeviceSigningKeys } from '../device-keys/device-signing-keys';
import { readTokenJwks } from '../device-keys/public-keys';
import { PRODUCTION_ENABLED_SERVICES } from '../external-services/production-enabled';
import type { ExternalService } from '../external-services/services';
import { UntriedInProductionError } from '../kms/production-guard';
import { createTokenSigner, deviceKeysMode } from './device-tokens.module';
import { KmsTokenSigner } from './kms-token-signer';
import { TOKEN_SIGNER, type TokenSignerPort } from './token-signer.port';

type SigningConfig = Pick<AppConfig, 'production'> &
  Partial<Pick<AppConfig, 'externalModes' | 'deviceTokenPublicKeysFile' | 'deviceTokenActiveKid'>>;

/**
 * Signataire du processus : `KmsTokenSigner` en mode `real`, sinon le faux partagé (refusé en production). `enabled`
 * ne sert qu'aux tests, comme pour `createKms`.
 */
export function createDeviceTokenSigner(
  config: SigningConfig,
  keys: DeviceSigningKeys | null,
  enabled: readonly ExternalService[] = PRODUCTION_ENABLED_SERVICES,
): Promise<TokenSignerPort> {
  const file = config.deviceTokenPublicKeysFile;
  const kid = config.deviceTokenActiveKid;
  // Réel seulement avec le JWKS configuré (`loadConfig` l'exige en mode `real`) ; sinon c'est le faux, refusé en
  // production par `createTokenSigner`.
  if (deviceKeysMode(config) !== 'real' || !file || !kid) return createTokenSigner(config);
  if (config.production && !enabled.includes('device-token-signer'))
    throw new UntriedInProductionError('device-token-signer');
  if (keys === null) throw new Error('Signataire des jetons : clés des terminaux absentes');
  return Promise.resolve(new KmsTokenSigner(keys, readTokenJwks(file, kid)));
}

const providers: Provider[] = [
  {
    provide: TOKEN_SIGNER,
    inject: [APP_CONFIG, { token: DEVICE_SIGNING_KEYS, optional: true }],
    useFactory: (config: AppConfig, keys: DeviceSigningKeys | undefined) =>
      createDeviceTokenSigner(config, keys ?? null),
  },
];

@Global()
@Module({ imports: [DeviceKeysModule], providers, exports: [TOKEN_SIGNER] })
export class DeviceTokenSigningModule {}
