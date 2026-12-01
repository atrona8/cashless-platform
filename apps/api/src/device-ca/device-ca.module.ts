// Autorité des terminaux pour l'API publique (plan IC-08). Hors production : le faux (fichiers de test ou mémoire).
// Mode `real` (`externalModes.deviceKeys === 'real'`) : `KmsDeviceCa`, qui signe par `DEVICE_SIGNING_KEYS` (écart
// C-006) ; en production, il est refusé tant que `device-ca` n'est pas dans `PRODUCTION_ENABLED_SERVICES`. La garde
// se déclenche dans la fabrique, donc avant le contrôle de démarrage de `DeviceKeysModule` (`onModuleInit`) : un
// réel non levé n'appelle jamais KMS.
import { Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config';
import { DEVICE_SIGNING_KEYS, type DeviceSigningKeys } from '../device-keys/device-signing-keys';
import { DeviceKeysModule } from '../device-keys/device-keys.module';
import { DeviceKeysConfigError, readAuthorityBundle } from '../device-keys/public-keys';
import { PRODUCTION_ENABLED_SERVICES } from '../external-services/production-enabled';
import type { ExternalService } from '../external-services/services';
import { FakeInProductionError, UntriedInProductionError } from '../kms/production-guard';
import { DEVICE_CA } from '../security/port-tokens';
import type { DeviceCaPort } from './device-ca.port';
import { FakeDeviceCa } from './fake-device-ca';
import { KmsDeviceCa } from './kms-device-ca';

export type DeviceCaConfig = Pick<
  AppConfig,
  'production' | 'deviceCaCertFile' | 'deviceCaFakeKeyFile'
> &
  Partial<Pick<AppConfig, 'deviceCaActiveCertSha256'>> & {
    externalModes?: Partial<AppConfig['externalModes']>;
  };

/** Garde de production, sans lecture de fichier ni appel à KMS. */
export function assertDeviceCaAllowed(
  config: Pick<DeviceCaConfig, 'production' | 'externalModes'>,
  enabled: readonly ExternalService[] = PRODUCTION_ENABLED_SERVICES,
): void {
  if (!config.production) return;
  if (config.externalModes?.deviceKeys !== 'real')
    throw new FakeInProductionError(['l’autorité des terminaux']);
  if (!enabled.includes('device-ca')) throw new UntriedInProductionError('device-ca');
}

/**
 * Réel seulement si `externalModes.deviceKeys === 'real'` est posé (`loadConfig` le pose toujours ; un littéral de
 * configuration qui l'omet garde le chemin du faux, donc refusé en production : refus dans les deux cas).
 * Production : faux refusé ; réel refusé s'il n'est pas levé, AVANT toute lecture de fichier et tout appel à KMS.
 * Hors production : réel ou faux selon le mode (la liste n'est consultée qu'en production).
 * `enabled` ne sert qu'aux tests, comme dans `createKms`.
 */
export async function createDeviceCa(
  config: DeviceCaConfig,
  keys?: DeviceSigningKeys,
  enabled: readonly ExternalService[] = PRODUCTION_ENABLED_SERVICES,
): Promise<DeviceCaPort> {
  assertDeviceCaAllowed(config, enabled);
  if (config.externalModes?.deviceKeys === 'real') return createRealDeviceCa(config, keys);
  const { deviceCaCertFile: certFile, deviceCaFakeKeyFile: keyFile } = config;
  if (certFile !== null && keyFile !== null) return FakeDeviceCa.fromFiles({ certFile, keyFile });
  if (certFile === null && keyFile === null) return FakeDeviceCa.inMemory();
  throw new Error(
    certFile === null
      ? 'DEVICE_CA_FAKE_KEY_FILE posé sans DEVICE_CA_CERT_FILE'
      : 'DEVICE_CA_CERT_FILE posé sans DEVICE_CA_FAKE_KEY_FILE : le faux de l’autorité ne peut pas émettre de certificat que le serveur accepte',
  );
}

function createRealDeviceCa(config: DeviceCaConfig, keys?: DeviceSigningKeys): DeviceCaPort {
  if (keys === undefined)
    throw new Error('DEVICE_SIGNING_KEYS manquant : autorité réelle sans signataire');
  if (config.deviceCaFakeKeyFile !== null)
    throw new DeviceKeysConfigError('DEVICE_CA_FAKE_KEY_FILE : interdit en mode real');
  if (config.deviceCaCertFile === null || config.deviceCaCertFile === undefined)
    throw new DeviceKeysConfigError('DEVICE_CA_CERT_FILE : réglage exigé en mode real');
  const active = config.deviceCaActiveCertSha256;
  if (active === null || active === undefined)
    throw new DeviceKeysConfigError('DEVICE_CA_ACTIVE_CERT_SHA256 : réglage exigé en mode real');
  return new KmsDeviceCa(keys, readAuthorityBundle(config.deviceCaCertFile, active));
}

/** Garde seule, construite sans dépendance de clés : elle tombe avant la construction des clés (et KMS). */
const DEVICE_CA_GUARD = Symbol('DEVICE_CA_GUARD');

@Module({
  providers: [
    { provide: DEVICE_CA_GUARD, inject: [APP_CONFIG], useFactory: assertDeviceCaAllowed },
  ],
  exports: [DEVICE_CA_GUARD],
})
class DeviceCaGuardModule {}

@Module({
  imports: [DeviceCaGuardModule, DeviceKeysModule],
  providers: [
    {
      provide: DEVICE_CA,
      inject: [APP_CONFIG, DEVICE_CA_GUARD, { token: DEVICE_SIGNING_KEYS, optional: true }],
      useFactory: (config: AppConfig, _guard: unknown, keys: DeviceSigningKeys | undefined) =>
        createDeviceCa(config, keys),
    },
  ],
  exports: [DEVICE_CA],
})
export class DeviceCaModule {}
