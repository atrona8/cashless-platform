// Signataire réel des jetons d'appareil (mission 12b-2, research R-02, interfaces.md §3 et §4) : JWS compact ES256
// assemblé à la main, la signature venant de KMS par `DeviceSigningKeys.sign('token', …)` (écart C-006 : aucune
// référence de clé ici). Le jeton est VÉRIFIÉ localement avec `jose` avant d'être remis : une conversion de signature
// fautive ne se voit jamais au premier appel du terminal. Ni les claims, ni la signature, ni le jeton n'entrent dans
// une erreur ou un journal.
import { compactVerify, importJWK, type JWK, type JWTPayload } from 'jose';
import { derToJose } from '../device-keys/ecdsa-der';
import {
  DEVICE_SIGN_MAX_MESSAGE_BYTES,
  type DeviceSigningKeys,
} from '../device-keys/device-signing-keys';
import type { DeviceTokenPublicKey } from '../device-keys/public-keys';
import { DEVICE_TOKEN_ALG, DEVICE_TOKEN_TYP, type TokenSignerPort } from './token-signer.port';

const b64 = (value: Uint8Array | string): string => Buffer.from(value).toString('base64url');

export class KmsTokenSigner implements TokenSignerPort {
  readonly isFake = false;
  readonly service = 'device-token-signer' as const;
  readonly kid: string;
  private readonly active: JWK;
  private readonly jwks: ReadonlyMap<string, JWK>;

  /** `publicKeys` : le JWKS lu par `readTokenJwks` (une active, les autres retirées : jamais signataires). */
  constructor(
    private readonly keys: DeviceSigningKeys,
    publicKeys: readonly DeviceTokenPublicKey[],
  ) {
    const actives = publicKeys.filter((entry) => entry.active);
    if (actives.length !== 1)
      throw new Error('KmsTokenSigner : exactement une clé active attendue');
    this.kid = actives[0]!.kid;
    this.active = Object.freeze({ ...actives[0]!.jwk });
    this.jwks = new Map(publicKeys.map((entry) => [entry.kid, Object.freeze({ ...entry.jwk })]));
  }

  async sign(claims: JWTPayload): Promise<string> {
    const header = b64(
      JSON.stringify({ alg: DEVICE_TOKEN_ALG, kid: this.kid, typ: DEVICE_TOKEN_TYP }),
    );
    const signingInput = `${header}.${b64(JSON.stringify(claims))}`;
    const message = Buffer.from(signingInput, 'ascii');
    if (message.length > DEVICE_SIGN_MAX_MESSAGE_BYTES)
      throw new Error('KmsTokenSigner : jeton à signer trop long');
    // `DeviceKeysUnavailableError` et les erreurs de clé traversent sans être transformées.
    const signature = derToJose(await this.keys.sign('token', message));
    const token = `${signingInput}.${b64(signature)}`;
    await this.verifyBeforeDelivery(token);
    return token;
  }

  /** Vérification locale par la clé publique ACTIVE du JWKS : rien n'est remis si elle échoue. */
  private async verifyBeforeDelivery(token: string): Promise<void> {
    try {
      const key = await importJWK(this.active, DEVICE_TOKEN_ALG);
      await compactVerify(token, key, { algorithms: [DEVICE_TOKEN_ALG] });
    } catch {
      throw new Error(
        'KmsTokenSigner : le jeton signé ne se vérifie pas avec la clé publique attendue',
      );
    }
  }

  publicJwk(): JWK {
    const { kty, crv, x, y, kid, alg } = this.active;
    return { kty, crv, x, y, kid, alg };
  }

  publicJwks(): ReadonlyMap<string, JWK> {
    return this.jwks;
  }
}
