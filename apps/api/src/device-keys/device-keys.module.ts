// Module des clés des terminaux (mission 12b-2, écart C-006). NON global ; n'exporte QUE `DEVICE_SIGNING_KEYS` : ni
// `SIGN_PORT`, ni `KMS_PROVIDER`, ni l'adaptateur AWS, ni le travailleur. C'est le seul fichier atteint par l'API
// publique qui importe `kms/kms.module.ts` (test d'architecture). Il n'importe pas le module Nest du service de clés.
// La vérification de démarrage se fait dans `onModuleInit`, donc APRÈS les gardes de production des fabriques
// (`device-ca`, `device-token-signer`) : un réel non levé ou un faux refusé n'appelle jamais KMS.
import {
  Inject,
  Module,
  type OnApplicationBootstrap,
  type OnModuleInit,
  type Provider,
} from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { APP_CONFIG, type AppConfig } from '../config/config';
import { FakeKms } from '../kms/fake-kms';
import { KmsKeyError, KmsUnavailableError } from '../kms/kms.ports';
import { createDeviceSigningKms, type DeviceSigningKmsConfig } from '../kms/kms.module';
import { FakeInProductionError } from '../kms/production-guard';
import { WorkerRegistry } from '../processes/worker';
import {
  bindDeviceSigningKeys,
  DEVICE_SIGNING_KEYS,
  DeviceKeysState,
  type DeviceSigningKeys,
  type KmsFailure,
  type SigningKms,
} from './device-signing-keys';
import { DeviceKeysChecker, expectedPublicKeys } from './key-check';
import { DeviceKeysConfigError, readAuthorityBundle, readTokenJwks } from './public-keys';

export const FAKE_DEVICE_CA_KEY_REF = 'fake-kms:ecc:device-ca';
export const FAKE_DEVICE_TOKEN_KEY_REF = 'fake-kms:ecc:device-token';
const DEFAULT_TIMEOUT_MS = 5000;

export type DeviceKeysConfig = DeviceSigningKmsConfig &
  Partial<Pick<AppConfig, 'deviceCaKeyRef' | 'deviceTokenKeyRef' | 'deviceKeysKmsTimeoutMs'>>;

function classify(error: unknown): KmsFailure {
  if (error instanceof KmsUnavailableError) return 'unavailable';
  if (error instanceof KmsKeyError) return 'key';
  return 'other';
}

export interface DeviceKeysParts {
  keys: DeviceSigningKeys;
  state: DeviceKeysState;
  mode: 'fake' | 'real';
  /** Rappel d'alarme, branché sur le contrôle de clés par le module. */
  alarmHook: { onKeyError: () => void };
}

/**
 * Construction testable (WP03, WP04, WP06 : avec `FakeKms`). En mode `fake` : références `fake-kms:ecc:device-ca` et
 * `fake-kms:ecc:device-token`, état `READY`. En mode `real` : les deux références sont exigées (refus qui nomme le
 * réglage), état `UNVERIFIED` jusqu'au contrôle de démarrage. Un faux en production est refusé.
 */
export function createDeviceKeysParts(config: DeviceKeysConfig, kms?: SigningKms): DeviceKeysParts {
  const mode = config.externalModes?.deviceKeys ?? (config.production ? 'real' : 'fake');
  const isFake = kms === undefined ? mode === 'fake' : kms instanceof FakeKms;
  if (config.production && isFake)
    throw new FakeInProductionError(['le signataire des clés des terminaux']);
  const refs =
    mode === 'fake'
      ? { ca: FAKE_DEVICE_CA_KEY_REF, token: FAKE_DEVICE_TOKEN_KEY_REF }
      : {
          ca: required(config.deviceCaKeyRef, 'DEVICE_CA_KEY_REF'),
          token: required(config.deviceTokenKeyRef, 'DEVICE_TOKEN_KEY_REF'),
        };
  const state = new DeviceKeysState(mode === 'fake' ? 'READY' : 'UNVERIFIED');
  const alarmHook = { onKeyError: () => undefined as void };
  const keys = bindDeviceSigningKeys({
    kms: kms ?? createDeviceSigningKms(config),
    refs,
    timeoutMs: config.deviceKeysKmsTimeoutMs ?? DEFAULT_TIMEOUT_MS,
    state,
    isFake,
    classify,
    onKeyError: () => alarmHook.onKeyError(),
  });
  return { keys, state, mode, alarmHook };
}

/** Fabrique de `DeviceSigningKeys` (interfaces.md §4) : même objet que celui du module, sans Nest. */
export function createDeviceSigningKeys(
  config: DeviceKeysConfig,
  kms?: SigningKms,
): DeviceSigningKeys {
  return createDeviceKeysParts(config, kms).keys;
}

function required(value: string | null | undefined, setting: string): string {
  if (value === null || value === undefined || value === '')
    throw new DeviceKeysConfigError(`${setting} : réglage exigé en mode real`);
  return value;
}

/** Ce que le module garde en interne (non exporté) : le signataire et, en `real`, le contrôle de clés. */
interface DeviceKeysRuntime {
  keys: DeviceSigningKeys;
  checker: DeviceKeysChecker | null;
}
const DEVICE_KEYS_RUNTIME = Symbol('DEVICE_KEYS_RUNTIME');

export function buildDeviceKeysRuntime(config: AppConfig): DeviceKeysRuntime {
  const parts = createDeviceKeysParts(config);
  if (parts.mode === 'fake') return { keys: parts.keys, checker: null };
  const bundle = required(config.deviceCaCertFile, 'DEVICE_CA_CERT_FILE');
  const jwks = required(config.deviceTokenPublicKeysFile, 'DEVICE_TOKEN_PUBLIC_KEYS_FILE');
  const expected = expectedPublicKeys(
    readAuthorityBundle(
      bundle,
      required(config.deviceCaActiveCertSha256, 'DEVICE_CA_ACTIVE_CERT_SHA256'),
    ),
    readTokenJwks(jwks, required(config.deviceTokenActiveKid, 'DEVICE_TOKEN_ACTIVE_KID')),
  );
  const checker = new DeviceKeysChecker({ keys: parts.keys, state: parts.state, expected });
  parts.alarmHook.onKeyError = () => checker.reportKeyError();
  return { keys: parts.keys, checker };
}

const providers: Provider[] = [
  {
    provide: DEVICE_KEYS_RUNTIME,
    inject: [APP_CONFIG],
    useFactory: (config: AppConfig) => buildDeviceKeysRuntime(config),
  },
  {
    provide: DEVICE_SIGNING_KEYS,
    inject: [DEVICE_KEYS_RUNTIME],
    useFactory: (runtime: DeviceKeysRuntime) => runtime.keys,
  },
];

@Module({ providers, exports: [DEVICE_SIGNING_KEYS] })
export class DeviceKeysModule implements OnModuleInit, OnApplicationBootstrap {
  constructor(
    @Inject(DEVICE_KEYS_RUNTIME) private readonly runtime: DeviceKeysRuntime,
    private readonly moduleRef: ModuleRef,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.runtime.checker?.startupCheck();
  }

  onApplicationBootstrap(): void {
    if (this.runtime.checker === null) return;
    // Pas de registre (tests unitaires) : l'alarme ne passe que par le journal du contrôle.
    let registry: WorkerRegistry;
    try {
      registry = this.moduleRef.get(WorkerRegistry, { strict: false });
    } catch {
      return;
    }
    registry.register(this.runtime.checker);
  }
}
