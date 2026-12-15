// `createApprovalToken` (mission E, WP10 ; interfaces.md §1.1 ; ADR-360, ADR-362, OP-N335, OP-N336) : le SUPERVISOR
// saisit son PIN sur le terminal d'un autre. Ordre : forme ; opération de la liste fermée ; essai de PIN COMPTÉ EN
// BASE (transaction à part, validée avant tout appel à Keycloak) ; « direct grant » du client d'approbation ; jeton
// vérifié (émetteur ET clés du royaume des terminaux) ; `sub` = compte miroir du valideur ; compteur remis à zéro ;
// enregistrement de la liaison (`approval_token_grant`) et audit dans la transaction idempotente.
// Secrets (NFR-002) : ni le PIN ni le jeton ne sont journalisés, audités ni conservés par l'idempotence (transitoire).
// Toute cause de refus rend le MÊME `403 APPROVAL_INVALID` ; `422` pour la seule forme.
import { Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AuditService } from '../../audit/audit.service';
import { TenantTx } from '../../db/tenant-tx';
import type { DeviceContext } from '../../device-identity/device-identity.port';
import { ProblemException } from '../../errors/problem';
import { isSqlError } from '../../errors/sqlstate-map';
import type { IdempotentTx } from '../../idempotency/idempotent.decorator';
import { requestIdOf } from '../../http/request-id.middleware';
import { STAFF_AUTHORIZATION_HEADER } from '../../identity/staff-token.decorator';
import {
  IDENTITY_VERIFIER,
  IdentityError,
  type IdentityVerifier,
  type VerifiedApprovalToken,
} from '../../identity/oidc-verifier';
import {
  TERMINAL_IDENTITY,
  TERMINAL_PIN_PATTERN,
  TerminalIdentityError,
  type TerminalGrant,
  type TerminalIdentity,
} from '../../identity/staff-accounts/terminal-identity';
import { approvalInvalid, identifyStaffMirror, isApprovalOperation } from './approval-binding';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACT_HASH = /^[0-9a-f]{64}$/;
const BEARER = /^Bearer\s+(\S+)\s*$/i;
/** Marge sous les 5 minutes que la base accepte au plus (écart d'horloge entre Keycloak et la base). */
const GRANT_MAX_MS = 299_000;

export interface ApprovalTokenInput {
  approverId: string;
  pin: string;
  operationId: string;
  actHash: string;
}

export interface ApprovalTokenIssued {
  approval_token: string;
  expires_at: string;
}

const formInvalid = (detail: string): ProblemException =>
  new ProblemException('VALIDATION_FAILED', { status: 422, detail });

/** Forme du corps ; le message ne répète jamais une valeur reçue (PIN compris). */
export function parseApprovalTokenCreate(body: unknown): ApprovalTokenInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    throw formInvalid('Corps JSON attendu.');
  const raw = body as Record<string, unknown>;
  const extra = Object.keys(raw).filter(
    (k) => !['approver_id', 'pin', 'operation_id', 'act_hash'].includes(k),
  );
  if (extra.length > 0) throw formInvalid('Champ inconnu.');
  const { approver_id: approverId, pin, operation_id: operationId, act_hash: actHash } = raw;
  if (typeof approverId !== 'string' || !UUID.test(approverId))
    throw formInvalid('approver_id : identifiant attendu.');
  if (typeof pin !== 'string' || !TERMINAL_PIN_PATTERN.test(pin))
    throw formInvalid('pin : six chiffres attendus.');
  if (typeof operationId !== 'string' || operationId === '')
    throw formInvalid('operation_id : valeur attendue.');
  if (typeof actHash !== 'string' || !ACT_HASH.test(actHash))
    throw formInvalid('act_hash : 64 caractères hexadécimaux attendus.');
  return { approverId: approverId.toLowerCase(), pin, operationId, actHash };
}

@Injectable()
export class ApprovalTokenService {
  constructor(
    private readonly tenant: TenantTx,
    private readonly audit: AuditService,
    @Inject(IDENTITY_VERIFIER) private readonly verifier: IdentityVerifier,
    @Inject(TERMINAL_IDENTITY) private readonly terminal: TerminalIdentity,
  ) {}

  async create(
    req: Request,
    device: DeviceContext,
    body: unknown,
    tx: IdempotentTx,
  ): Promise<ApprovalTokenIssued> {
    const input = parseApprovalTokenCreate(body);
    const callerId = await this.caller(req, device);
    if (!isApprovalOperation(input.operationId)) throw approvalInvalid();

    await this.countAttempt(device, input.approverId);
    const grant = await this.passwordGrant(input);
    const verified = await this.verifyToken(grant);
    await this.checkApprover(device, input.approverId, verified);
    await this.tenant.run(device.operatorId, (client) =>
      client.query('SELECT staff_pin_check_ok($1)', [input.approverId]),
    );

    const expires = new Date(Math.min(verified.expiresAt.getTime(), Date.now() + GRANT_MAX_MS));
    return tx.run(async (client) => {
      try {
        await client.query('SELECT approval_token_grant_create($1, $2, $3, $4, $5, $6, $7)', [
          verified.jti,
          input.approverId,
          device.deviceId,
          callerId,
          input.operationId,
          input.actHash,
          expires,
        ]);
      } catch (error) {
        if (isSqlError(error) && error.code === 'CL091') throw approvalInvalid();
        throw error;
      }
      await this.audit.record(client, {
        actorId: callerId,
        actorRole: null,
        origin: `device:${device.deviceId}`,
        requestId: requestIdOf(req) || null,
        operatorId: device.operatorId,
        action: 'APPROVAL_TOKEN_ISSUED',
        objectType: 'approval_token_grant',
        objectId: verified.jti,
        approverId: input.approverId,
        // Jamais le jeton ni le PIN ; l'empreinte est réduite à 8 caractères.
        after: {
          operation_id: input.operationId,
          approver_id: input.approverId,
          act_hash_prefix: input.actHash.slice(0, 8),
        },
      });
      return { approval_token: grant.accessToken, expires_at: expires.toISOString() };
    });
  }

  /** Personne connectée sur le terminal (session du caissier), s'il y en a une ; jamais le valideur lui-même. */
  private async caller(req: Request, device: DeviceContext): Promise<string | null> {
    const header = req.header(STAFF_AUTHORIZATION_HEADER);
    if (header === undefined) return null;
    const token = BEARER.exec(header)?.[1];
    if (!token) throw new ProblemException('UNAUTHENTICATED');
    let jti: string | undefined;
    try {
      jti = (await this.verifier.verifyStaffSession(token)).tokenId;
    } catch (error) {
      if (error instanceof IdentityError && error.kind === 'UNAVAILABLE')
        throw new ProblemException('SERVICE_UNAVAILABLE');
      throw new ProblemException('UNAUTHENTICATED');
    }
    if (!jti) throw new ProblemException('UNAUTHENTICATED');
    const userId = await this.tenant.run(device.operatorId, async (client) => {
      const { rows } = await client.query<{ user_id: string | null }>(
        'SELECT staff_session_check($1, $2) AS user_id',
        [jti, device.deviceId],
      );
      return rows[0]?.user_id ?? null;
    });
    if (!userId) throw new ProblemException('UNAUTHENTICATED');
    return userId;
  }

  /** Essai compté en base, transaction VALIDÉE avant l'appel à Keycloak (un refus ultérieur ne l'annule pas). */
  private async countAttempt(device: DeviceContext, approverId: string): Promise<void> {
    let outcome: string;
    try {
      outcome = await this.tenant.run(device.operatorId, async (client) => {
        const { rows } = await client.query<{ r: string }>(
          'SELECT begin_staff_pin_check($1, $2) AS r',
          [approverId, device.deviceId],
        );
        return rows[0]?.r ?? 'REFUSED';
      });
    } catch (error) {
      if (isSqlError(error) && error.code === 'CL088') throw approvalInvalid();
      throw error;
    }
    if (outcome !== 'OK') throw approvalInvalid();
  }

  private async passwordGrant(input: ApprovalTokenInput): Promise<TerminalGrant> {
    try {
      // Identifiant de connexion du miroir = `app_user.id` (research R-15).
      return await this.terminal.passwordGrant('APPROVAL', input.approverId, input.pin);
    } catch (error) {
      if (error instanceof TerminalIdentityError && error.kind === 'REJECTED')
        throw approvalInvalid();
      throw new ProblemException('SERVICE_UNAVAILABLE');
    }
  }

  private async verifyToken(grant: TerminalGrant): Promise<VerifiedApprovalToken> {
    try {
      return await this.verifier.verifyApproval(grant.accessToken);
    } catch (error) {
      if (error instanceof IdentityError && error.kind === 'UNAVAILABLE')
        throw new ProblemException('SERVICE_UNAVAILABLE');
      throw approvalInvalid();
    }
  }

  /** `sub` du jeton = compte miroir du valideur demandé, ACTIVE, du prestataire du terminal. */
  private async checkApprover(
    device: DeviceContext,
    approverId: string,
    verified: VerifiedApprovalToken,
  ): Promise<void> {
    const person = await this.tenant.run(device.operatorId, (client) =>
      identifyStaffMirror(client, verified.issuer, verified.subject),
    );
    if (
      !person ||
      person.user_id !== approverId ||
      person.status !== 'ACTIVE' ||
      person.operator_id !== device.operatorId
    )
      throw approvalInvalid();
  }
}
