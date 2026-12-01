// Signataire des jetons d'appareil (contracts/device-tokens.md « Ports », research R-07, plan IC-08) : JWT ES256,
// en-tête `kid` et `typ = device+jwt`. Deux adaptateurs : le faux en mémoire (refusé en production) et
// `KmsTokenSigner` (clé P-256 dans KMS, mission 12b-2, processus public seul). La VÉRIFICATION est séparée de la
// signature : `TokenVerificationKeys` ne porte que des clés publiques et ne demande aucun droit sur KMS.
import type { JWK, JWTPayload } from 'jose';

export { TOKEN_SIGNER } from '../security/port-tokens';

/** Clés publiques des jetons acceptés (active et retirées), lues par tous les processus qui vérifient. */
export const TOKEN_VERIFICATION_KEYS = Symbol('TOKEN_VERIFICATION_KEYS');

/** Seul algorithme émis et accepté (R-07) : ni `none`, ni HMAC, ni autre courbe. */
export const DEVICE_TOKEN_ALG = 'ES256';
export const DEVICE_TOKEN_TYP = 'device+jwt';

export interface TokenVerificationKeys {
  /** Clés publiques acceptées par `kid` (une `Map`, jamais un objet) ; objets stables d'un appel à l'autre. */
  publicJwks(): ReadonlyMap<string, JWK>;
}

export interface TokenSignerPort extends TokenVerificationKeys {
  readonly isFake?: boolean;
  /** Service externe d'un adaptateur RÉEL : doit figurer dans `PRODUCTION_ENABLED_SERVICES` en production. */
  readonly service?: 'device-token-signer';
  /** Identifiant de la clé ACTIVE, posé dans l'en-tête `kid`. */
  readonly kid: string;
  /** Signe les claims : JWT compact, en-tête `{ alg: ES256, kid, typ: device+jwt }`. */
  sign(claims: JWTPayload): Promise<string>;
  /** Clé publique de la clé active (`kty`, `crv`, `x`, `y`, `kid`, `alg`) ; jamais de partie privée. */
  publicJwk(): JWK;
}
