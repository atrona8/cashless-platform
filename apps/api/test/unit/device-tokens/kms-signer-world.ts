// Monde de test du signataire réel des jetons (mission 12b-2, WP04) : `FakeKms`, JWKS dont les clés vivent dans
// `FakeKms`, signataire lié par la fabrique de WP02, et fabrique de jetons forgés signés par une clé choisie. Les
// clés privées restent dans `FakeKms` ; rien n'est écrit sur disque hors du gabarit de WP01 (dossier temporaire).
import { Buffer } from 'node:buffer';
import { derToJose } from '../../../src/device-keys/ecdsa-der';
import {
  createDeviceKeysParts,
  type DeviceKeysConfig,
  type DeviceKeysParts,
} from '../../../src/device-keys/device-keys.module';
import type { DeviceSigningKeys, SigningKms } from '../../../src/device-keys/device-signing-keys';
import { readTokenJwks, type DeviceTokenPublicKey } from '../../../src/device-keys/public-keys';
import type { AppConfig } from '../../../src/config/config';
import { KmsTokenSigner } from '../../../src/device-tokens/kms-token-signer';
import { FakeKms } from '../../../src/kms/fake-kms';
import { makeTokenJwks, type TokenJwks } from '../../support/device-keys-fixtures';

export const TOKEN_CONFIG = {
  deviceTokenIssuer: 'https://api.cashless.test',
  deviceTokenTtlSeconds: 900,
  clockToleranceSeconds: 120,
};

export const b64 = (value: string | Uint8Array): string => Buffer.from(value).toString('base64url');

export interface SignerWorld extends DeviceKeysParts {
  kms: FakeKms;
  jwks: TokenJwks;
  entries: DeviceTokenPublicKey[];
  /** Références `FakeKms` des clés du JWKS, dans l'ordre du fichier. */
  refs: string[];
  keys: DeviceSigningKeys;
  signer: KmsTokenSigner;
  config: DeviceKeysConfig;
}

export async function signerWorld(
  options: {
    count?: number;
    activeIndex?: number;
    timeoutMs?: number;
    wrap?: (kms: FakeKms) => SigningKms;
  } = {},
): Promise<SignerWorld> {
  const kms = new FakeKms();
  const activeIndex = options.activeIndex ?? 0;
  const jwks = await makeTokenJwks(options.count ?? 2, { kms, activeIndex });
  const refs = jwks.signers.map((signer) => signer.kmsRef!);
  const config: DeviceKeysConfig = {
    production: false,
    externalModes: { deviceKeys: 'real' } as AppConfig['externalModes'],
    deviceCaKeyRef: await kms.createKey('ECC_NIST_P256'),
    deviceTokenKeyRef: refs[activeIndex]!,
    deviceKeysKmsTimeoutMs: options.timeoutMs ?? 5000,
  };
  const parts = createDeviceKeysParts(config, options.wrap ? options.wrap(kms) : kms);
  parts.state.status = 'READY';
  const entries = readTokenJwks(jwks.file, jwks.kids[activeIndex]!);
  kms.resetCalls();
  return {
    ...parts,
    kms,
    jwks,
    entries,
    refs,
    config,
    signer: new KmsTokenSigner(parts.keys, entries),
  };
}

/** Jeton JWS compact dont l'en-tête et les claims sont choisis, signé par la clé KMS de rang `index` du JWKS. */
export async function forgeWith(
  world: Pick<SignerWorld, 'kms' | 'refs'>,
  index: number,
  header: Record<string, unknown>,
  claims: Record<string, unknown>,
): Promise<string> {
  const signingInput = `${b64(JSON.stringify(header))}.${b64(JSON.stringify(claims))}`;
  const der = await world.kms.sign(world.refs[index]!, Buffer.from(signingInput, 'ascii'));
  return `${signingInput}.${b64(derToJose(der))}`;
}
