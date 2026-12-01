// Borne C-006 au niveau de l'injection (mission 12b-2, WP06, T026) : le processus public n'a AUCUN accès au service de
// clés autre que `DEVICE_SIGNING_KEYS`. `SIGN_PORT` et `KMS_PROVIDER` ne se résolvent dans aucun module qu'il
// compose. Le test d'architecture (`architecture.spec.ts`, WP02) prouve la même borne par les importations ; celui-ci
// la prouve sur le graphe d'injection réellement compilé. Hors production, avec le faux (`DEVICE_KEYS=fake`).
import 'reflect-metadata';
import { Global, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { APP_CONFIG, loadConfig } from '../../../src/config/config';
import { DeviceCaModule } from '../../../src/device-ca/device-ca.module';
import { DeviceKeysModule } from '../../../src/device-keys/device-keys.module';
import { DEVICE_SIGNING_KEYS } from '../../../src/device-keys/device-signing-keys';
import { DeviceTokenSigningModule } from '../../../src/device-tokens/device-token-signing.module';
import { KMS_PROVIDER } from '../../../src/kms/kms.module';
import {
  DATA_KEY_PORT,
  DECRYPT_PORT,
  KEY_ADMIN_PORT,
  MAC_PORT,
  SIGN_PORT,
} from '../../../src/kms/kms.ports';
import { PublicProcessModule } from '../../../src/processes/public.module';
import { WorkerRegistry } from '../../../src/processes/worker';

const FORBIDDEN: Array<[string, symbol]> = [
  ['SIGN_PORT', SIGN_PORT],
  ['KMS_PROVIDER', KMS_PROVIDER],
  ['MAC_PORT', MAC_PORT],
  ['DATA_KEY_PORT', DATA_KEY_PORT],
  ['DECRYPT_PORT', DECRYPT_PORT],
  ['KEY_ADMIN_PORT', KEY_ADMIN_PORT],
];

function resolves(app: { get(token: symbol, o: { strict: boolean }): unknown }, token: symbol) {
  try {
    app.get(token, { strict: false });
    return true;
  } catch {
    return false;
  }
}

describe('processus public : aucun port du service de clés (C-006)', () => {
  const config = loadConfig({ NODE_ENV: 'test', DEVICE_KEYS: 'fake' });

  it('modules de clés du public (autorité, signataire des jetons) : DEVICE_SIGNING_KEYS oui, aucun port', async () => {
    @Global()
    @Module({
      providers: [{ provide: APP_CONFIG, useValue: config }, WorkerRegistry],
      exports: [APP_CONFIG, WorkerRegistry],
    })
    class ConfigStub {}
    const module = await Test.createTestingModule({
      imports: [ConfigStub, DeviceKeysModule, DeviceCaModule, DeviceTokenSigningModule],
    }).compile();
    try {
      expect(resolves(module, DEVICE_SIGNING_KEYS)).toBe(true);
      for (const [name, token] of FORBIDDEN)
        expect([name, resolves(module, token)]).toEqual([name, false]);
    } finally {
      await module.close();
    }
  });

  it('PublicProcessModule compilé hors production avec le faux : aucun port, DEVICE_SIGNING_KEYS oui', async () => {
    const saved = { ...process.env };
    Object.assign(process.env, { NODE_ENV: 'test', DEVICE_KEYS: 'fake' });
    try {
      const module = await Test.createTestingModule({ imports: [PublicProcessModule] }).compile();
      try {
        expect(resolves(module, DEVICE_SIGNING_KEYS)).toBe(true);
        for (const [name, token] of FORBIDDEN)
          expect([name, resolves(module, token)]).toEqual([name, false]);
      } finally {
        await module.close();
      }
    } finally {
      for (const key of ['NODE_ENV', 'DEVICE_KEYS']) {
        if (saved[key] === undefined) delete process.env[key];
        else process.env[key] = saved[key];
      }
    }
  });
});
