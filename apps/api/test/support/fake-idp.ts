// Faux serveur d'identité (research R-01) : paire de clés ES256 en mémoire, JWKS locale, jetons valides et
// volontairement défectueux. Jamais utilisé hors des tests.
import { randomUUID } from 'node:crypto';
import type { Provider } from '@nestjs/common';
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type CryptoKey,
  type JWTPayload,
  type JWTVerifyGetKey,
} from 'jose';
import type { Client } from 'pg';
import { loadConfig, type OidcConfig } from '../../src/config/config';
import { IDENTITY_VERIFIER, JoseIdentityVerifier } from '../../src/identity/oidc-verifier';
import { withOwner } from './db';
import { TerminalRealm } from './terminal-realm-tokens';
import type { Role, ScopeType } from '../../src/identity/principal';

const KID = 'fake-idp-key';

export type DefectiveKind =
  | 'expired'
  | 'wrongIssuer'
  | 'wrongAudience'
  | 'otherKey'
  | 'noExp'
  | 'algNone'
  | 'malformed';
export const DEFECTIVE_KINDS: DefectiveKind[] = [
  'expired',
  'wrongIssuer',
  'wrongAudience',
  'otherKey',
  'noExp',
  'algNone',
  'malformed',
];

export interface PersonInput {
  /** NULL : personne de la plateforme. */
  operatorId: string | null;
  roles?: Array<{ role: Role; scopeType: ScopeType; scopeId?: string | null }>;
  status?: 'ACTIVE' | 'DISABLED';
}

export interface TestPerson {
  userId: string;
  subject: string;
  /** Jeton d'accès du royaume `cashless` (route de personne, `Authorization`). Jamais pour `X-Staff-Authorization`. */
  token: string;
  /** Prestataire de la personne (NULL : plateforme) ; lu par `staffToken`. */
  operatorId?: string | null;
}

const base64url = (value: object): string =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

export class FakeIdp {
  private constructor(
    private readonly privateKey: CryptoKey,
    private readonly otherKey: CryptoKey,
    readonly keys: JWTVerifyGetKey,
    readonly config: OidcConfig,
    /** Clé publique de vérification (JWK), pour la copie locale d'une passerelle de banc (WP25). */
    readonly publicJwk: Record<string, unknown> = {},
    /** Royaume `cashless-terminal` : jetons d'approbation et de session (mission E, WP10). */
    readonly terminal: TerminalRealm = undefined as never,
  ) {}

  static async create(config: OidcConfig = loadConfig().oidc): Promise<FakeIdp> {
    const { privateKey, publicKey } = await generateKeyPair('ES256');
    const other = await generateKeyPair('ES256');
    const jwk = { ...(await exportJWK(publicKey)), kid: KID, alg: 'ES256', use: 'sig' };
    return new FakeIdp(
      privateKey,
      other.privateKey,
      createLocalJWKSet({ keys: [jwk] }),
      config,
      jwk,
      await TerminalRealm.create(config),
    );
  }

  verifier(): JoseIdentityVerifier {
    return new JoseIdentityVerifier(this.keys, this.config, this.terminal.verification());
  }

  provider(): Provider {
    return { provide: IDENTITY_VERIFIER, useValue: this.verifier() };
  }

  /** Jeton d'accès valide (5 min) ; `overrides` remplace ou ajoute des claims (ex. `operator_id`, `roles`). */
  accessToken(subject: string, overrides: JWTPayload = {}): Promise<string> {
    // `auth_time` : instant de l'authentification (secondes epoch), maintenant par défaut, comme un jeton frais de
    // Keycloak ; `{ auth_time: undefined }` l'omet, une autre valeur la remplace (garde de réauthentification, WP05).
    const authTime = Math.floor(Date.now() / 1000);
    return this.sign(
      { aud: this.config.audience, auth_time: authTime, ...overrides },
      subject,
      300,
    );
  }

  /** Jeton d'accès défectueux d'une sorte donnée, pour une personne par ailleurs valide. */
  async defective(kind: DefectiveKind, subject: string): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    switch (kind) {
      case 'expired':
        return this.sign({ aud: this.config.audience, iat: now - 600, exp: now - 60 }, subject, 0);
      case 'wrongIssuer':
        return this.sign({ aud: this.config.audience, iss: 'https://intrus.test' }, subject, 300);
      case 'wrongAudience':
        return this.sign({ aud: 'autre-api' }, subject, 300);
      case 'otherKey':
        return this.sign({ aud: this.config.audience }, subject, 300, this.otherKey);
      case 'noExp':
        return new SignJWT({ aud: this.config.audience })
          .setProtectedHeader({ alg: 'ES256', kid: KID })
          .setIssuer(this.config.issuer)
          .setSubject(subject)
          .setIssuedAt()
          .sign(this.privateKey);
      case 'algNone':
        return `${base64url({ alg: 'none', typ: 'JWT' })}.${base64url({
          iss: this.config.issuer,
          aud: this.config.audience,
          sub: subject,
          iat: now,
          exp: now + 300,
        })}.`;
      case 'malformed':
        return 'pas.un.jeton';
    }
  }

  /** Personne et attributions insérées en rôle propriétaire ; rend son jeton d'accès. */
  async createPerson(db: Client, input: PersonInput): Promise<TestPerson> {
    const subject = `sub-${randomUUID()}`;
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO app_user (operator_id, issuer, subject, email, display_name)
       VALUES ($1, $2, $3, $4, 'Personne de test') RETURNING id`,
      [input.operatorId, this.config.issuer, subject, `${subject}@test.local`],
    );
    const userId = rows[0]!.id;
    for (const role of input.roles ?? []) {
      await db.query(
        `INSERT INTO role_assignment (user_id, role, scope_type, scope_id) VALUES ($1, $2, $3, $4)`,
        [userId, role.role, role.scopeType, role.scopeId ?? null],
      );
    }
    if (input.status === 'DISABLED') {
      await db.query(
        `UPDATE app_user SET status = 'DISABLED', disabled_at = clock_timestamp() WHERE id = $1`,
        [userId],
      );
    }
    return {
      userId,
      subject,
      token: await this.accessToken(subject),
      operatorId: input.operatorId,
    };
  }

  private readonly staffSessions = new Map<string, string>();
  private readonly staffInFlight = new Map<string, Promise<string>>();

  /**
   * Jeton de SESSION du personnel de terrain (mission E, WP08, E10) : jeton du royaume `cashless-terminal` lié en
   * base au terminal `deviceId` (`staff_session`), comme `createStaffSession` le fait. Pour `X-Staff-Authorization`,
   * qui n'accepte plus le jeton du royaume `cashless`. Compte miroir créé au besoin ; un même couple (personne,
   * terminal) reçoit le même jeton tant que sa session est ouverte.
   */
  staffToken(person: TestPerson, deviceId: string): Promise<string> {
    // Appels simultanés du même couple : une seule session (index unique `staff_session_one_open`).
    const key = `${person.userId}:${deviceId}`;
    const previous = this.staffInFlight.get(key) ?? Promise.resolve('');
    const next = previous.catch(() => '').then(() => this.openStaffSession(person, deviceId, key));
    this.staffInFlight.set(key, next);
    return next;
  }

  private openStaffSession(person: TestPerson, deviceId: string, key: string): Promise<string> {
    return withOwner(async (db) => {
      const cached = this.staffSessions.get(key);
      if (cached) {
        const { rows } = await db.query(
          `SELECT 1 FROM staff_session WHERE user_id = $1 AND device_id = $2 AND revoked_at IS NULL
              AND expires_at > clock_timestamp() + interval '1 minute'`,
          [person.userId, deviceId],
        );
        if (rows.length > 0) return cached;
      }
      const { rows: owner } = await db.query<{ operator_id: string }>(
        'SELECT operator_id FROM app_user WHERE id = $1',
        [person.userId],
      );
      const operatorId = owner[0]!.operator_id;
      await this.terminal.mirror(
        db,
        { userId: person.userId, subject: person.subject },
        operatorId,
      );
      const { rows: mirror } = await db.query<{ kc_subject: string }>(
        'SELECT kc_subject FROM staff_mirror_account WHERE user_id = $1',
        [person.userId],
      );
      const jti = randomUUID();
      await db.query(
        `UPDATE staff_session SET revoked_at = clock_timestamp(), revoked_reason = 'REPLACED'
          WHERE user_id = $1 AND device_id = $2 AND revoked_at IS NULL`,
        [person.userId, deviceId],
      );
      await db.query(
        `INSERT INTO staff_session (jti, operator_id, user_id, device_id, expires_at)
         VALUES ($1, $2, $3, $4, clock_timestamp() + interval '11 hours')`,
        [jti, operatorId, person.userId, deviceId],
      );
      const token = await this.terminal.sessionToken({
        subject: mirror[0]!.kc_subject,
        jti,
        ttlSeconds: 11 * 3600,
      });
      this.staffSessions.set(key, token);
      return token;
    });
  }

  sign(
    claims: JWTPayload,
    subject: string,
    ttlSeconds: number,
    key: CryptoKey = this.privateKey,
  ): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({ iss: this.config.issuer, iat: now, exp: now + ttlSeconds, ...claims })
      .setProtectedHeader({ alg: 'ES256', kid: KID })
      .setSubject(subject)
      .sign(key);
  }
}
