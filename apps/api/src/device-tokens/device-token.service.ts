// Jeton d'appareil (contracts/device-tokens.md, research R-07) : fabrication et vérification. Le jeton ne prouve que
// l'identité du terminal (`sub`), la clé à laquelle il est lié (`cnf.jkt`) et sa famille (`fid`) : `operator_id`,
// `serial` et `event_id` sont recopiés pour le contrat mais jamais crus — la garde relit le terminal en base à chaque
// requête, ainsi que la révocation de la famille.
import { createPublicKey, randomBytes } from 'node:crypto';
import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  calculateJwkThumbprint,
  decodeProtectedHeader,
  importJWK,
  jwtVerify,
  type JWK,
  type JWTPayload,
} from 'jose';
import { APP_CONFIG, type AppConfig } from '../config/config';
import {
  DEVICE_TOKEN_ALG,
  DEVICE_TOKEN_TYP,
  TOKEN_SIGNER,
  TOKEN_VERIFICATION_KEYS,
  type TokenSignerPort,
  type TokenVerificationKeys,
} from './token-signer.port';

export const DEVICE_TOKEN_AUDIENCE = 'cashless-device';

export interface DeviceTokenInput {
  deviceId: string;
  operatorId: string;
  serial: string;
  /** Événement d'affectation ; `null` pour un terminal sans affectation. */
  eventId: string | null;
  /** Clé publique de signature du terminal (SPKI DER, EC P-256) : `cnf.jkt` en est l'empreinte RFC 7638. */
  signingSpki: Buffer;
  familyId: string;
}

export interface IssuedDeviceToken {
  token: string;
  jti: string;
  /** Durée de validité en secondes (`expires_in`). */
  expiresIn: number;
  expiresAt: Date;
}

export interface DeviceTokenClaims {
  deviceId: string;
  /** Claim du contrat, jamais cru : relu en base par la garde. */
  operatorIdClaim: string;
  /** Claim du contrat, jamais cru : relu en base par la garde. */
  serialClaim: string;
  /** Claim du contrat, jamais cru : relu en base par la garde. */
  eventIdClaim: string | null;
  /** Empreinte RFC 7638 de la clé de signature du terminal, comparée à celle du terminal enregistré. */
  jkt: string;
  familyId: string;
  jti: string;
  issuedAt: Date;
  expiresAt: Date;
}

/** Jeton refusé, quelle qu'en soit la raison (la raison n'est jamais renvoyée au client). */
export class DeviceTokenError extends Error {
  constructor(options?: { cause?: unknown }) {
    super('Jeton d’appareil invalide', options);
    this.name = 'DeviceTokenError';
  }
}

/** Empreinte RFC 7638 (SHA-256) d'une clé publique EC P-256 donnée en SPKI DER ; toute autre clé est refusée. */
export async function p256Thumbprint(spki: Buffer): Promise<string> {
  const key = createPublicKey({ key: spki, format: 'der', type: 'spki' });
  if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails?.namedCurve !== 'prime256v1')
    throw new Error('clé de signature EC P-256 attendue');
  const { kty, crv, x, y } = key.export({ format: 'jwk' });
  return calculateJwkThumbprint({ kty: kty!, crv: crv!, x: x!, y: y! }, 'sha256');
}

const nonEmpty = (value: unknown): value is string => typeof value === 'string' && value !== '';

@Injectable()
export class DeviceTokenService {
  /** Clés importées, par objet JWK (le JWKS est lu au démarrage : une rotation exige un redémarrage, R-04). */
  private readonly imported = new WeakMap<object, Awaited<ReturnType<typeof importJWK>>>();
  private readonly signer: TokenSignerPort | null;
  private readonly keys: TokenVerificationKeys;

  constructor(
    // Absent hors du processus public : seul celui-ci signe (mission 12b-2, C-006). `null`, jamais `undefined`.
    @Optional() @Inject(TOKEN_SIGNER) signer: TokenSignerPort | null,
    @Inject(APP_CONFIG)
    private readonly config: Pick<
      AppConfig,
      'deviceTokenIssuer' | 'deviceTokenTtlSeconds' | 'clockToleranceSeconds'
    >,
    @Inject(TOKEN_VERIFICATION_KEYS) keys?: TokenVerificationKeys,
  ) {
    this.signer = signer ?? null;
    const verification = keys ?? this.signer;
    if (verification === null) throw new Error('DeviceTokenService : aucune clé de vérification');
    this.keys = verification;
  }

  async issue(input: DeviceTokenInput, now: Date = new Date()): Promise<IssuedDeviceToken> {
    // Défaut de câblage, pas une indisponibilité : jamais un 503.
    if (this.signer === null)
      throw new Error('DeviceTokenService : aucun signataire dans ce processus');
    const iat = Math.floor(now.getTime() / 1000);
    const expiresIn = this.config.deviceTokenTtlSeconds;
    const jti = randomBytes(16).toString('base64url');
    const claims: JWTPayload = {
      iss: this.config.deviceTokenIssuer,
      aud: DEVICE_TOKEN_AUDIENCE,
      sub: input.deviceId,
      operator_id: input.operatorId,
      serial: input.serial,
      event_id: input.eventId,
      cnf: { jkt: await p256Thumbprint(input.signingSpki) },
      fid: input.familyId,
      iat,
      exp: iat + expiresIn,
      jti,
    };
    return {
      token: await this.signer.sign(claims),
      jti,
      expiresIn,
      expiresAt: new Date((iat + expiresIn) * 1000),
    };
  }

  /** Clé de vérification du `kid` : `kid` chaîne non vide présent dans le JWKS, sinon refus (aucune cryptographie). */
  private async keyOf(kid: unknown): Promise<Awaited<ReturnType<typeof importJWK>>> {
    if (!nonEmpty(kid)) throw new Error('kid absent');
    const jwk: JWK | undefined = this.keys.publicJwks().get(kid);
    if (jwk === undefined) throw new Error('kid inconnu');
    let key = this.imported.get(jwk);
    if (key === undefined) {
      key = await importJWK(jwk, DEVICE_TOKEN_ALG);
      this.imported.set(jwk, key);
    }
    return key;
  }

  /** Claims d'un jeton valide, ou `DeviceTokenError` : ES256 seul, `kid` déclaré, `typ`, `iss`, `aud`, `exp`. */
  async verify(token: string): Promise<DeviceTokenClaims> {
    try {
      // Refus avant toute vérification cryptographique : un `kid` étranger n'est la clé d'aucune autorité déclarée.
      const key = await this.keyOf(decodeProtectedHeader(token).kid);
      const { payload } = await jwtVerify(token, key, {
        algorithms: [DEVICE_TOKEN_ALG],
        typ: DEVICE_TOKEN_TYP,
        issuer: this.config.deviceTokenIssuer,
        audience: DEVICE_TOKEN_AUDIENCE,
        clockTolerance: this.config.clockToleranceSeconds,
        requiredClaims: ['sub', 'iat', 'exp', 'jti', 'fid', 'cnf', 'operator_id', 'serial'],
      });
      const {
        sub,
        iat,
        exp,
        jti,
        fid,
        cnf,
        operator_id: operatorId,
        serial,
        event_id: eventId,
      } = payload;
      const jkt = (cnf as { jkt?: unknown } | null)?.jkt;
      if (
        !nonEmpty(sub) ||
        !nonEmpty(jti) ||
        !nonEmpty(fid) ||
        !nonEmpty(jkt) ||
        !nonEmpty(operatorId) ||
        !nonEmpty(serial) ||
        !(eventId === null || eventId === undefined || nonEmpty(eventId)) ||
        typeof iat !== 'number' ||
        typeof exp !== 'number'
      )
        throw new Error('claims mal formés');
      return {
        deviceId: sub,
        operatorIdClaim: operatorId,
        serialClaim: serial,
        eventIdClaim: eventId ?? null,
        jkt,
        familyId: fid,
        jti,
        issuedAt: new Date(iat * 1000),
        expiresAt: new Date(exp * 1000),
      };
    } catch (cause) {
      throw new DeviceTokenError({ cause });
    }
  }
}
