// Faux royaume Keycloak `cashless-terminal` (mission E, WP10) : paire de clés ES256 en mémoire, jetons d'approbation et
// de session signés comme ceux du royaume réel (émetteur, audience, `jti`, `iat`, `exp`), PIN vérifiés par un faux
// `TerminalIdentity` qui rend de VRAIS jetons signés. Modèle : `fake-idp.ts` ; réutilisé par WP08 (session).
// Un jeton d'approbation ne porte NI `act` NI `act_hash` : la liaison est une ligne `approval_token_grant`
// (`bindGrant`, amorçage en propriétaire ; l'API l'écrit par `approval_token_grant_create`).
import { randomUUID } from 'node:crypto';
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type CryptoKey,
  type JWTPayload,
} from 'jose';
import type { Client } from 'pg';
import type { OidcConfig } from '../../src/config/config';
import type { TerminalRealmVerification } from '../../src/identity/oidc-verifier';
import {
  FakeTerminalIdentity,
  TerminalIdentityError,
  type TerminalGrant,
  type TerminalGrantClient,
} from '../../src/identity/staff-accounts/terminal-identity';

const KID = 'fake-terminal-realm-key';
export const TERMINAL_ISSUER = 'https://terminal-idp.test/realms/cashless-terminal';
export const TERMINAL_SESSION_AUDIENCE = 'cashless-api';

export interface TerminalTokenInput {
  subject: string;
  jti?: string;
  /** Durée de vie en secondes (défaut : 120 pour l'approbation, 3600 pour la session). */
  ttlSeconds?: number;
  /** Signé par une autre clé que celle du royaume (jeton à rejeter). */
  otherKey?: boolean;
  /** Remplacements de claims (`iss`, `aud`, ...). */
  claims?: JWTPayload;
}

export interface GrantInput {
  jti: string;
  operatorId: string;
  approverId: string;
  deviceId: string;
  callerUserId?: string | null;
  act: string;
  actHash: string;
  /** Secondes avant l'échéance de la liaison (1 à 300 ; défaut 240). */
  expiresInSeconds?: number;
}

export class TerminalRealm {
  private constructor(
    private readonly privateKey: CryptoKey,
    private readonly otherPrivateKey: CryptoKey,
    private readonly keys: ReturnType<typeof createLocalJWKSet>,
    readonly oidc: OidcConfig,
    /** Clé publique du royaume (JWK, `kid` posé) : copie répliquée de la passerelle (`edge_identity_key`, banc). */
    readonly publicJwk: Record<string, unknown> = {},
  ) {}

  static async create(oidc: OidcConfig): Promise<TerminalRealm> {
    const pair = await generateKeyPair('ES256');
    const other = await generateKeyPair('ES256');
    const jwk = { ...(await exportJWK(pair.publicKey)), kid: KID, alg: 'ES256', use: 'sig' };
    return new TerminalRealm(
      pair.privateKey,
      other.privateKey,
      createLocalJWKSet({ keys: [jwk] }),
      oidc,
      jwk,
    );
  }

  verification(): TerminalRealmVerification {
    return {
      keys: this.keys,
      issuer: TERMINAL_ISSUER,
      sessionAudience: TERMINAL_SESSION_AUDIENCE,
    };
  }

  approvalToken(input: TerminalTokenInput): Promise<string> {
    return this.sign(this.oidc.approvalAudience, input, 120);
  }

  sessionToken(input: TerminalTokenInput): Promise<string> {
    return this.sign(TERMINAL_SESSION_AUDIENCE, input, 3600);
  }

  /** Faux `TerminalIdentity` dont `passwordGrant` rend un vrai jeton signé par ce royaume. */
  identity(): SigningTerminalIdentity {
    return new SigningTerminalIdentity(this);
  }

  /** Compte miroir de la personne (`sub` du royaume = `person.subject`) ; sans effet s'il existe déjà. */
  async mirror(
    db: Client,
    person: { userId: string; subject: string },
    operatorId: string,
  ): Promise<void> {
    await db.query(
      `INSERT INTO staff_mirror_account (user_id, operator_id, realm, kc_subject, desired_enabled, synced_enabled,
                                         pin_set, synced_at)
       VALUES ($1, $2, 'cashless-terminal', $3, true, true, true, clock_timestamp())
       ON CONFLICT (user_id) DO NOTHING`,
      [person.userId, operatorId, person.subject],
    );
  }

  /** Liaison du jeton à l'action (amorçage en propriétaire : mêmes colonnes que `approval_token_grant_create`). */
  async bindGrant(db: Client, grant: GrantInput): Promise<void> {
    await db.query(
      `INSERT INTO approval_token_grant (jti, operator_id, approver_id, device_id, caller_user_id, act, act_hash,
                                         issued_at, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, clock_timestamp() - interval '1 second',
               clock_timestamp() + make_interval(secs => $8))`,
      [
        grant.jti,
        grant.operatorId,
        grant.approverId,
        grant.deviceId,
        grant.callerUserId ?? null,
        grant.act,
        grant.actHash,
        grant.expiresInSeconds ?? 240,
      ],
    );
  }

  private sign(audience: string, input: TerminalTokenInput, defaultTtl: number): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const ttl = input.ttlSeconds ?? defaultTtl;
    return new SignJWT({
      iss: TERMINAL_ISSUER,
      aud: audience,
      iat: now,
      exp: now + ttl,
      jti: input.jti ?? randomUUID(),
      ...input.claims,
    })
      .setProtectedHeader({ alg: 'ES256', kid: KID })
      .setSubject(input.subject)
      .sign(input.otherKey ? this.otherPrivateKey : this.privateKey);
  }
}

/** Comme `FakeTerminalIdentity` (PIN, essais), mais le jeton rendu est signé par le faux royaume. */
export class SigningTerminalIdentity extends FakeTerminalIdentity {
  /** Dernier `jti` rendu, pour les tests. */
  lastJti: string | null = null;
  /** Nombre d'appels à `passwordGrant` (essais réellement envoyés au « serveur d'identité »). */
  grantCalls = 0;
  /** Jeton rendu à la place du jeton signé par ce royaume (test de borne entre royaumes). */
  forceToken: string | null = null;

  constructor(private readonly realm: TerminalRealm) {
    super();
  }

  override async passwordGrant(
    client: TerminalGrantClient,
    username: string,
    pin: string,
  ): Promise<TerminalGrant> {
    this.grantCalls += 1;
    const base = await super.passwordGrant(client, username, pin);
    if (this.forceToken) return { accessToken: this.forceToken, expiresIn: base.expiresIn };
    const entry = [...this.accounts.entries()].find(([, a]) => a.username === username);
    if (!entry) throw new TerminalIdentityError('REJECTED');
    this.lastJti = randomUUID();
    const input = { subject: entry[0], jti: this.lastJti, ttlSeconds: base.expiresIn };
    return {
      accessToken:
        client === 'APPROVAL'
          ? await this.realm.approvalToken(input)
          : await this.realm.sessionToken(input),
      expiresIn: base.expiresIn,
    };
  }
}

export interface IssueInput {
  approver: { userId: string; subject: string };
  operatorId: string;
  deviceId: string;
  /** Opération et empreinte ENREGISTRÉES dans la liaison. */
  act: string;
  actHash: string;
  callerUserId?: string | null;
  jti?: string;
  ttlSeconds?: number;
  otherKey?: boolean;
  /** `false` : jeton signé sans ligne de liaison (« claims seuls »). */
  bind?: boolean;
  /** Claims ajoutés au jeton (ils ne sont jamais lus : `act` et `act_hash` y sont ignorés). */
  claims?: JWTPayload;
}

/**
 * Ce que fait `createApprovalToken` de bout en bout, sans le PIN : compte miroir, jeton signé, liaison en base.
 * Rend le jeton ; son `jti` est `input.jti`.
 */
export async function issueApproval(
  realm: TerminalRealm,
  db: Client,
  input: IssueInput,
): Promise<string> {
  const jti = input.jti ?? randomUUID();
  await realm.mirror(db, input.approver, input.operatorId);
  if (input.bind !== false)
    await realm.bindGrant(db, {
      jti,
      operatorId: input.operatorId,
      approverId: input.approver.userId,
      deviceId: input.deviceId,
      callerUserId: input.callerUserId ?? null,
      act: input.act,
      actHash: input.actHash,
    });
  return realm.approvalToken({
    subject: input.approver.subject,
    jti,
    ttlSeconds: input.ttlSeconds,
    otherKey: input.otherKey,
    claims: input.claims,
  });
}
