// Jeton d'approbation sur place (`X-Approval-Token`, ADR-74, contracts/approvals.md) : la seconde personne
// s'authentifie sur le même terminal ; son jeton (5 min, usage unique, lié à l'action et à la requête exacte) fait
// d'elle le valideur. La garde vérifie le jeton ; la consommation se fait DANS la transaction métier
// (`consumeOnsiteApproval`), pour qu'un jeton ne soit consommé que si le travail est validé.
import {
  applyDecorators,
  Inject,
  Injectable,
  Logger,
  SetMetadata,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { auditContext } from '../../audit/audit-context';
import type { AuditService } from '../../audit/audit.service';
import { TenantTx, type TxClient } from '../../db/tenant-tx';
import { ProblemException } from '../../errors/problem';
import { isSqlError } from '../../errors/sqlstate-map';
import {
  IDENTITY_VERIFIER,
  IdentityError,
  type IdentityVerifier,
  type VerifiedApprovalToken,
} from '../../identity/oidc-verifier';
import {
  requestPrincipal,
  type Principal,
  type Role,
  type ScopeType,
} from '../../identity/principal';
import type { StaffRole } from '../../identity/roles.decorator';
import { exercisedRole, resolveChain, type ScopeRef } from '../../identity/scope-resolver';
import { TENANT_CONTEXT, type TenantContextProvider } from '../../tenancy/tenant-context';
import {
  approvalInvalid,
  checkApprovalGrant,
  identifyStaffMirror,
  isApprovalOperation,
} from '../issue/approval-binding';
import { requestActHash } from './act-hash';

export const APPROVAL_TOKEN_HEADER = 'X-Approval-Token';
const ONSITE = 'approval:onsite';

export interface OnsiteApprovalOptions {
  /** operationId du contrat : doit figurer dans `APPROVAL_OPERATIONS` et dans la liaison en base. */
  operationId: string;
  /** Rôle exigé du valideur, sur la portée de l'opération (ou une portée englobante). */
  role: StaffRole;
  /** Portée de l'opération ; par défaut, le prestataire de la transaction. */
  scope?: (req: Request) => ScopeRef;
  /**
   * Jeton exigé seulement au-delà d'un seuil que la route connaît (ex. `deposit_cash_return_single_max`) : sans en-tête, la
   * garde laisse passer SANS valideur, et c'est la route qui refuse (`APPROVAL_REQUIRED`) si le seuil est dépassé.
   * Un jeton présenté est toujours vérifié en entier.
   */
  optional?: boolean;
}

export interface OnsiteApproval {
  approverId: string;
  jti: string;
  operationId: string;
  /** Empreinte de la requête REÇUE (recalculée côté serveur), comparée à la liaison en base à la consommation. */
  actHash: string;
  expiresAt: Date;
}

export type OnsiteRequest = Request & { onsiteApproval?: OnsiteApproval };

const invalid = approvalInvalid;

@Injectable()
export class OnsiteApprovalGuard implements CanActivate {
  private readonly logger = new Logger('OnsiteApproval');

  constructor(
    private readonly reflector: Reflector,
    @Inject(IDENTITY_VERIFIER) private readonly verifier: IdentityVerifier,
    private readonly tx: TenantTx,
    @Inject(TENANT_CONTEXT) private readonly tenant: TenantContextProvider,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.get<OnsiteApprovalOptions | undefined>(
      ONSITE,
      context.getHandler(),
    );
    if (!options) return true;
    const req = context.switchToHttp().getRequest<OnsiteRequest>();
    if (options.optional && !req.header(APPROVAL_TOKEN_HEADER)) return true;
    req.onsiteApproval = await this.verify(req, requestPrincipal(req), options);
    return true;
  }

  /** Toute anomalie → 403 APPROVAL_INVALID ; la raison exacte n'est écrite que dans le journal serveur. */
  private verify(
    req: Request,
    caller: Principal,
    options: OnsiteApprovalOptions,
  ): Promise<OnsiteApproval> {
    const token = req.header(APPROVAL_TOKEN_HEADER);
    if (!token) throw new ProblemException('APPROVAL_REQUIRED', { status: 403 });
    return verifyOnsiteApproval(
      { verifier: this.verifier, tx: this.tx, logger: this.logger },
      {
        token,
        operationId: options.operationId,
        role: options.role,
        actHash: requestActHash(req),
        callerUserId: caller.userId,
        operatorId: () => this.tenant.current(req).operatorId,
        scope: (operatorId) => options.scope?.(req) ?? { type: 'OPERATOR', id: operatorId },
      },
    );
  }
}

export interface ApprovalVerifierDeps {
  verifier: IdentityVerifier;
  tx: TenantTx;
  logger: Logger;
}

export interface ApprovalVerification {
  token: string;
  /** operationId du contrat, comparé à la liaison en base (`act`). */
  operationId: string;
  role: StaffRole;
  /** Empreinte de la requête exacte (`requestActHash`), comparée à la liaison en base (`act_hash`). */
  actHash: string;
  /** Appelant personne : le valideur ne peut pas être lui. Absent : appelant terminal (aucune personne). */
  callerUserId?: string;
  /** Prestataire de l'appelant (celui de la requête ou du terminal) : le valideur doit en être. */
  operatorId: () => string;
  /** Portée sur laquelle le valideur doit exercer le rôle (lue après les contrôles de la personne). */
  scope: (operatorId: string) => ScopeRef | Promise<ScopeRef>;
}

/**
 * Vérification COMMUNE du jeton d'approbation, pour la garde d'un appelant personne et pour celle d'un appelant
 * terminal (`device-onsite-approval.ts`) : signature, émetteur ET clés du royaume `cashless-terminal`, audience,
 * durée ; opération de la liste fermée ; valideur (compte miroir) connu, `ACTIVE`, distinct de l'appelant personne,
 * du même prestataire ; rôle exercé sur la portée. Le jeton ne porte NI `act` NI `act_hash` : leur comparaison à la
 * requête reçue se fait en base, après l'INSERT d'usage (`recordApprovalUse` → `approval_token_grant_check`), dans la
 * transaction métier. Toute anomalie → 403 APPROVAL_INVALID (raison au journal seulement) ; identité indisponible → 503.
 */
export async function verifyOnsiteApproval(
  deps: ApprovalVerifierDeps,
  input: ApprovalVerification,
): Promise<OnsiteApproval> {
  const reject = (reason: string): never => {
    deps.logger.warn(`jeton d'approbation refusé (${input.operationId}) : ${reason}`);
    throw invalid();
  };

  let verified: VerifiedApprovalToken;
  try {
    verified = await deps.verifier.verifyApproval(input.token);
  } catch (error) {
    if (error instanceof IdentityError && error.kind === 'UNAVAILABLE')
      throw new ProblemException('SERVICE_UNAVAILABLE');
    return reject('signature, émetteur, audience ou durée');
  }
  if (!isApprovalOperation(input.operationId)) return reject('opération hors liste');

  const operatorId = input.operatorId();
  const person = await deps.tx.run(operatorId, (client) =>
    identifyStaffMirror(client, verified.issuer, verified.subject),
  );
  if (!person || person.status !== 'ACTIVE') return reject('valideur inconnu ou désactivé');
  if (input.callerUserId !== undefined && person.user_id === input.callerUserId)
    return reject('valideur = appelant');
  if (person.operator_id !== operatorId) return reject("valideur d'un autre prestataire");

  const approver: Principal = {
    userId: person.user_id,
    operatorId: person.operator_id,
    issuer: verified.issuer,
    subject: verified.subject,
    assignments: person.assignments.map((a) => ({
      role: a.role as Role,
      scopeType: a.scope_type as ScopeType,
      scopeId: a.scope_id,
    })),
  };
  const target = await input.scope(operatorId);
  const chain = await deps.tx.run(operatorId, (client) => resolveChain(client, target));
  if (!exercisedRole(approver, [input.role], chain))
    return reject(`valideur sans le rôle ${input.role}`);

  return {
    approverId: person.user_id,
    jti: verified.jti,
    operationId: input.operationId,
    actHash: input.actHash,
    expiresAt: verified.expiresAt,
  };
}

/** Route qui exige une seconde personne sur place (`X-Approval-Token`). */
export const RequiresOnsiteApproval = (options: OnsiteApprovalOptions): MethodDecorator =>
  applyDecorators(SetMetadata(ONSITE, options), UseGuards(OnsiteApprovalGuard));

/** Appelant enregistré avec la consommation : une personne, ou un terminal et sa session de vendeur. */
export type ApprovalCaller =
  | { userId: string }
  // Session nulle : `unlockVendor` et `unlockCashier` seulement (ADR-367) ; la base refuse toute autre opération.
  | { deviceId: string; vendorSessionId: string | null; targetId: string };

/**
 * Consommation COMMUNE (`approval_token_use`, usage unique) dans la transaction métier : `ON CONFLICT (jti) DO NOTHING`,
 * 0 ligne → 403 APPROVAL_INVALID (travail annulé), `23514` (échéance passée) → 403 APPROVAL_INVALID ; audit
 * `APPROVAL_TOKEN_USED`. `used_at` garde sa valeur par défaut (`clock_timestamp()`).
 */
export async function recordApprovalUse(
  client: TxClient,
  req: Request,
  audit: AuditService,
  approval: OnsiteApproval,
  caller: ApprovalCaller,
): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    "SELECT current_setting('app.operator_id') AS id",
  );
  const operatorId = rows[0]!.id;
  const byDevice = 'deviceId' in caller;
  let consumed: number;
  try {
    const inserted = await client.query(
      `INSERT INTO approval_token_use (jti, operator_id, operation_id, approver_id, caller_id,
                                      caller_device_id, caller_vendor_session_id, target_id, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (jti) DO NOTHING`,
      [
        approval.jti,
        operatorId,
        approval.operationId,
        approval.approverId,
        byDevice ? null : caller.userId,
        byDevice ? caller.deviceId : null,
        byDevice ? caller.vendorSessionId : null,
        byDevice ? caller.targetId : null,
        approval.expiresAt,
      ],
    );
    consumed = inserted.rowCount ?? 0;
  } catch (error) {
    // Échéance passée entre la garde et la transaction (contrainte expires_at > used_at).
    if (isSqlError(error) && error.code === '23514') throw invalid();
    throw error;
  }
  if (consumed !== 1) throw invalid();
  // Liaison en base (ADR-362) : seule source de `act`, `act_hash` et du valideur ; tout écart annule le travail.
  const bound = await checkApprovalGrant(
    client,
    approval.jti,
    approval.operationId,
    approval.actHash,
    byDevice ? caller.deviceId : null,
  );
  if (bound !== approval.approverId) throw invalid();
  await audit.record(client, {
    ...auditContext(req),
    operatorId,
    action: 'APPROVAL_TOKEN_USED',
    objectType: 'approval_token_use',
    objectId: approval.jti,
    approverId: approval.approverId,
    after: { operation_id: approval.operationId, approver_id: approval.approverId },
  });
  return approval.approverId;
}

/**
 * Consomme le jeton vérifié par la garde, dans la transaction métier (`IdempotentTx.run`) ; rend le valideur à
 * transmettre à la base (jamais lu dans le corps). Jeton déjà consommé → 403 APPROVAL_INVALID, travail annulé.
 */
export async function consumeOnsiteApproval(
  client: TxClient,
  req: Request,
  audit: AuditService,
): Promise<string> {
  const approval = (req as OnsiteRequest).onsiteApproval;
  if (!approval) throw new Error('consumeOnsiteApproval : route sans @RequiresOnsiteApproval');
  return recordApprovalUse(client, req, audit, approval, {
    userId: requestPrincipal(req).userId,
  });
}
