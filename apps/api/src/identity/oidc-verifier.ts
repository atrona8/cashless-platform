// Vérification des jetons OIDC (contracts/identity.md « Jeton d'accès », research R-01, R-09, R-11).
// Port `IdentityVerifier` : implémentation `jose` en production (JWKS distante), JWKS locale en test (faux serveur).
// Le jeton ne prouve que l'identité (iss, sub) : les rôles annoncés ne sont jamais lus (R-11 A3).
import { createRemoteJWKSet, errors, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import type { OidcConfig, TerminalIdentitySettings } from '../config/config';

export const IDENTITY_VERIFIER = Symbol('IDENTITY_VERIFIER');

/** Algorithmes admis : asymétriques seulement (ni `none`, ni HMAC). */
export const ALLOWED_ALGORITHMS = ['RS256', 'ES256'];
/** Durée de vie maximale d'un jeton d'approbation sur place (R-09). */
export const APPROVAL_TOKEN_MAX_SECONDS = 300;
/** Durée de vie maximale d'un jeton de session du personnel de terrain (ADR-361 : 12 h au plus). */
export const STAFF_SESSION_MAX_SECONDS = 12 * 3600;

export interface VerifiedToken {
  issuer: string;
  subject: string;
  tokenId?: string;
  /** Claim `operator_id` facultatif : comparé au prestataire de la personne, jamais utilisé seul. */
  operatorClaim?: string;
  /**
   * Revendication `auth_time` du jeton VÉRIFIÉ (secondes epoch), seulement si c'est un nombre fini ; sinon absente.
   * Lue par la garde `RecentAuthGuard` (réauthentification récente) ; jamais prise d'un en-tête.
   */
  authTime?: number;
  expiresAt: Date;
}

/**
 * Jeton d'approbation du royaume `cashless-terminal` : il ne prouve que le valideur (`sub`) et son identifiant
 * (`jti`). L'action et la requête visées ne sont PAS lues dans le jeton : elles sont dans `approval_token_grant`
 * (ADR-362, OP-N335), relue en base à l'usage.
 */
export interface VerifiedApprovalToken extends VerifiedToken {
  jti: string;
  issuedAt: Date;
}

export interface IdentityVerifier {
  /** Jeton d'accès d'une personne : royaume `cashless` seulement. */
  verifyAccess(token: string): Promise<VerifiedToken>;
  /** Jeton d'approbation : royaume `cashless-terminal` seulement (émetteur ET clés de ce royaume). */
  verifyApproval(token: string): Promise<VerifiedApprovalToken>;
  /** Jeton de session du personnel de terrain : royaume `cashless-terminal` seulement, `jti` exigé, 12 h au plus. */
  verifyStaffSession(token: string): Promise<VerifiedToken>;
}

/** Second émetteur : le royaume `cashless-terminal` (émetteur, clés publiques, audience de session). */
export interface TerminalRealmVerification {
  keys: JWTVerifyGetKey;
  issuer: string;
  sessionAudience: string;
}

/** `INVALID` : jeton refusé (401/403) ; `UNAVAILABLE` : clés publiques injoignables (503, jamais d'acceptation). */
export class IdentityError extends Error {
  constructor(
    readonly kind: 'INVALID' | 'UNAVAILABLE',
    options?: { cause?: unknown },
  ) {
    super(
      `Jeton ${kind === 'INVALID' ? 'invalide' : 'invérifiable : clés publiques injoignables'}`,
      options,
    );
    this.name = 'IdentityError';
  }
}

export class JoseIdentityVerifier implements IdentityVerifier {
  constructor(
    private readonly keys: JWTVerifyGetKey,
    private readonly config: OidcConfig,
    /** Absent : tout jeton du royaume des terminaux est refusé (jamais de repli sur le royaume `cashless`). */
    private readonly terminal?: TerminalRealmVerification,
  ) {
    // Deux royaumes, deux émetteurs : un seul émetteur pour les deux ferait accepter un jeton d'un royaume pour l'autre.
    if (terminal && sameIssuer(terminal.issuer, config.issuer))
      throw new Error(
        "L'émetteur du royaume des terminaux doit différer de celui du royaume cashless",
      );
  }

  async verifyAccess(token: string): Promise<VerifiedToken> {
    return verified(
      await this.verify(token, this.keys, this.config.issuer, this.config.audience, ['exp', 'sub']),
    );
  }

  async verifyApproval(token: string): Promise<VerifiedApprovalToken> {
    const realm = this.realm();
    const payload = await this.verify(
      token,
      realm.keys,
      realm.issuer,
      this.config.approvalAudience,
      ['exp', 'sub', 'iat', 'jti'],
    );
    const { jti, iat, exp } = payload;
    if (typeof jti !== 'string' || jti === '') throw new IdentityError('INVALID');
    if (
      typeof iat !== 'number' ||
      typeof exp !== 'number' ||
      exp - iat > APPROVAL_TOKEN_MAX_SECONDS
    ) {
      throw new IdentityError('INVALID');
    }
    return { ...verified(payload), jti, issuedAt: new Date(iat * 1000) };
  }

  async verifyStaffSession(token: string): Promise<VerifiedToken> {
    const realm = this.realm();
    const payload = await this.verify(token, realm.keys, realm.issuer, realm.sessionAudience, [
      'exp',
      'sub',
      'iat',
      'jti',
    ]);
    const { jti, iat, exp } = payload;
    if (typeof jti !== 'string' || jti === '') throw new IdentityError('INVALID');
    if (typeof iat !== 'number' || typeof exp !== 'number' || exp - iat > STAFF_SESSION_MAX_SECONDS)
      throw new IdentityError('INVALID');
    return verified(payload);
  }

  private realm(): TerminalRealmVerification {
    if (!this.terminal) throw new IdentityError('INVALID');
    return this.terminal;
  }

  private async verify(
    token: string,
    keys: JWTVerifyGetKey,
    issuer: string,
    audience: string,
    requiredClaims: string[],
  ): Promise<JWTPayload> {
    try {
      const { payload } = await jwtVerify(token, keys, {
        issuer,
        audience,
        algorithms: ALLOWED_ALGORITHMS,
        clockTolerance: this.config.clockToleranceSeconds,
        requiredClaims,
      });
      return payload;
    } catch (error) {
      throw new IdentityError(unavailable(error) ? 'UNAVAILABLE' : 'INVALID', { cause: error });
    }
  }
}

function sameIssuer(a: string, b: string): boolean {
  return a.replace(/\/+$/, '') === b.replace(/\/+$/, '');
}

/** Clés injoignables : délai dépassé, réponse non 200 ou illisible, ou erreur réseau (hors erreurs `jose`). */
function unavailable(error: unknown): boolean {
  if (error instanceof errors.JWKSTimeout || error instanceof errors.JWKSInvalid) return true;
  if (error instanceof errors.JOSEError) return error.code === 'ERR_JOSE_GENERIC';
  return true;
}

function verified(payload: JWTPayload): VerifiedToken {
  if (
    typeof payload.sub !== 'string' ||
    payload.sub === '' ||
    typeof payload.iss !== 'string' ||
    typeof payload.exp !== 'number'
  ) {
    throw new IdentityError('INVALID');
  }
  const operatorClaim = payload.operator_id;
  if (operatorClaim !== undefined && typeof operatorClaim !== 'string')
    throw new IdentityError('INVALID');
  return {
    issuer: payload.iss,
    subject: payload.sub,
    tokenId: typeof payload.jti === 'string' ? payload.jti : undefined,
    operatorClaim,
    authTime:
      typeof payload.auth_time === 'number' && Number.isFinite(payload.auth_time)
        ? payload.auth_time
        : undefined,
    expiresAt: new Date(payload.exp * 1000),
  };
}

/** Vérifieur de production : JWKS distante, mise en cache et rechargement limités par `jose`. */
export function createIdentityVerifier(
  config: OidcConfig,
  terminal?: Pick<TerminalIdentitySettings, 'issuer' | 'jwksUri' | 'sessionAudience'>,
): IdentityVerifier {
  const remote = (uri: string) =>
    createRemoteJWKSet(new URL(uri), { timeoutDuration: 2000, cooldownDuration: 30000 });
  // Réglage du royaume des terminaux absent (poste local sans Keycloak dédié) : approbation et session refusées.
  const realm: TerminalRealmVerification | undefined =
    terminal?.issuer && terminal.jwksUri
      ? {
          keys: remote(terminal.jwksUri),
          issuer: terminal.issuer,
          sessionAudience: terminal.sessionAudience,
        }
      : undefined;
  return new JoseIdentityVerifier(remote(config.jwksUri), config, realm);
}
