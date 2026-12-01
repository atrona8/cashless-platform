// Jetons d'appareil (plan IC-08) : service de fabrication et de vérification, et clés publiques de vérification.
// Importé par l'API publique (émission, vérification) et par le processus des clés de bracelet (vérification seule).
// Ce module n'exporte PAS `TOKEN_SIGNER` : le signataire vit dans `device-token-signing.module.ts`, importé par le
// seul processus public (mission 12b-2, C-006). Il n'atteint de `device-keys/` que `public-keys.ts` (lecture du JWKS,
// aucun droit de clé).
//
// Clés de vérification : en mode `real` (explicite, ou production sans réglage), le JWKS configuré ; aucun
// signataire construit, aucun droit KMS, aucune garde `device-token-signer` (ce n'est pas un faux). Le JWKS est lu au
// démarrage : une rotation exige un redémarrage (research R-04). Sinon : le faux partagé du processus ; en production
// le faux est refusé. « Real » suppose le JWKS configuré (`loadConfig` l'exige) ; une configuration montée à la main
// sans lui retombe sur le faux, donc sur le refus en production.
import { Module, type Provider } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config';
import { readTokenJwks } from '../device-keys/public-keys';
import { FakeInProductionError } from '../kms/production-guard';
import { DeviceTokenService } from './device-token.service';
import { FakeTokenSigner } from './fake-token-signer';
import {
  TOKEN_VERIFICATION_KEYS,
  type TokenSignerPort,
  type TokenVerificationKeys,
} from './token-signer.port';

type TokenKeysConfig = Pick<AppConfig, 'production'> &
  Partial<Pick<AppConfig, 'externalModes' | 'deviceTokenPublicKeysFile' | 'deviceTokenActiveKid'>>;

// Un seul faux par processus Node : les deux processus HTTP d'un même test (API publique, clés de bracelet)
// vérifient avec la même clé publique que celle qui signe (plan IC-08, risques).
let sharedFake: Promise<FakeTokenSigner> | null = null;

/** Mode des clés des terminaux : réglage explicite, sinon `real` en production et `fake` ailleurs. */
export function deviceKeysMode(config: TokenKeysConfig): 'fake' | 'real' {
  return config.externalModes?.deviceKeys ?? (config.production ? 'real' : 'fake');
}

/** Production : refus (aucun réglage ne l'évite). Hors production : faux signataire en mémoire. */
export function createTokenSigner(config: Pick<AppConfig, 'production'>): Promise<TokenSignerPort> {
  if (config.production) throw new FakeInProductionError(['le signataire des jetons d’appareil']);
  sharedFake ??= FakeTokenSigner.create();
  return sharedFake;
}

/** Clés publiques du JWKS configuré, sous forme de `Map` figée de copies (aucune partie privée). */
export function jwksVerificationKeys(config: TokenKeysConfig): TokenVerificationKeys | null {
  if (
    deviceKeysMode(config) !== 'real' ||
    !config.deviceTokenPublicKeysFile ||
    !config.deviceTokenActiveKid
  )
    return null;
  const entries = readTokenJwks(config.deviceTokenPublicKeysFile, config.deviceTokenActiveKid);
  const map = new Map(entries.map((entry) => [entry.kid, Object.freeze({ ...entry.jwk })]));
  return { publicJwks: () => map };
}

/**
 * Fabrique de `TOKEN_VERIFICATION_KEYS` (testable sans Nest). Volontairement NON asynchrone et sans dépendance autre que
 * la configuration : le refus du faux en production reste levé de façon synchrone, comme avant. Dans le processus
 * public, le faux hors production est le même objet que celui du signataire (un seul faux par processus Node).
 */
export function createVerificationKeys(
  config: TokenKeysConfig,
): TokenVerificationKeys | Promise<TokenVerificationKeys> {
  return jwksVerificationKeys(config) ?? createTokenSigner(config);
}

const providers: Provider[] = [
  { provide: TOKEN_VERIFICATION_KEYS, inject: [APP_CONFIG], useFactory: createVerificationKeys },
  DeviceTokenService,
];

@Module({ providers, exports: [TOKEN_VERIFICATION_KEYS, DeviceTokenService] })
export class DeviceTokensModule {}
