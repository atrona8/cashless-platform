// `createStaffSession` (mission E, WP08 ; interfaces.md §1.1 ; ADR-360, ADR-361, OP-N333, OP-N334 ; FR-013, FR-014,
// NFR-001, NFR-002, NFR-003). Le caissier ouvre une session de 12 h au plus avec son PIN, au guichet.
// Ordre exact : forme (422) ; caissier de l'événement du terminal et compte miroir (lecture) ; essai COMPTÉ EN BASE et
// VALIDÉ (`begin_staff_pin_check`, verrou de ligne, 5e faux = 15 min) AVANT tout appel au royaume ; « direct grant » ;
// jeton vérifié (émetteur ET clés du royaume des terminaux), `sub` = miroir ; compteur remis à zéro ; liaison au
// terminal (`staff_session_open`) et audit dans la transaction idempotente.
// Refus : `401 STAFF_PIN_INVALID`, MÊME corps pour PIN faux, inconnu, bloqué, désactivé, sans rôle `CASHIER` sur
// l'événement du terminal, à activer. Un refus qui n'a pas appelé le royaume fait un appel factice (même durée,
// compte inexistant) : l'écart de temps ne dit pas si le caissier existe.
// Secrets : ni le PIN ni le jeton dans un journal, l'audit ou une erreur. A RELIRE PAR UNE PERSONNE (comptage des
// essais, liaison au terminal).
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { AuditService, type AuditContext } from '../../audit/audit.service';
import { PIN_PATTERN } from '../../common/pin-pattern';
import { TenantTx } from '../../db/tenant-tx';
import type { DeviceContext } from '../../device-identity/device-identity.port';
import { ProblemException } from '../../errors/problem';
import { isSqlError } from '../../errors/sqlstate-map';
import type { IdempotentTx } from '../../idempotency/idempotent.decorator';
import { isUuid } from '../../organization/platform/platform.dto';
import { IDENTITY_VERIFIER, IdentityError, type IdentityVerifier } from '../oidc-verifier';
import {
  TERMINAL_IDENTITY,
  TerminalIdentityError,
  type TerminalIdentity,
} from '../staff-accounts/terminal-identity';

/** Durée maximale d'une session (ADR-361) : constante du code, pas un réglage (E13). */
export const STAFF_SESSION_MAX_MS = 12 * 3600 * 1000;
/** Marge sous les 12 h que la base accepte au plus (écart d'horloge entre le royaume et la base). */
const SESSION_MARGIN_MS = 5_000;

export interface StaffSessionInput {
  cashierId: string;
  pin: string;
}

export interface StaffSessionIssued {
  access_token: string;
  token_type: 'Bearer';
  expires_at: string;
}

/** Refus unique (NFR-001) : aucun détail propre à la cause. */
export const staffPinInvalid = (): ProblemException => new ProblemException('STAFF_PIN_INVALID');

/** Corps : forme exacte, sans écho de valeur (jamais le PIN). */
export function parseStaffSessionCreate(body: unknown): StaffSessionInput {
  const record = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  if (
    Object.keys(record).length !== 2 ||
    typeof record.cashier_id !== 'string' ||
    !isUuid(record.cashier_id) ||
    typeof record.pin !== 'string' ||
    !PIN_PATTERN.test(record.pin)
  )
    throw new ProblemException('VALIDATION_FAILED', {
      status: 422,
      detail: 'cashier_id : identifiant et pin : six chiffres attendus.',
    });
  return { cashierId: record.cashier_id.toLowerCase(), pin: record.pin };
}

@Injectable()
export class StaffSessionService {
  constructor(
    private readonly tenant: TenantTx,
    private readonly audit: AuditService,
    @Inject(IDENTITY_VERIFIER) private readonly verifier: IdentityVerifier,
    @Inject(TERMINAL_IDENTITY) private readonly identity: TerminalIdentity,
  ) {}

  async open(
    device: DeviceContext,
    input: StaffSessionInput,
    tx: IdempotentTx,
    audit: AuditContext,
  ): Promise<StaffSessionIssued> {
    const operatorId = device.operatorId;
    const userId = input.cashierId;

    // 1. Lecture : caissier de l'événement du terminal, compte miroir. Rien n'est compté ici.
    const subject = device.eventId
      ? await this.tenant.run(operatorId, (client) => this.cashierSubject(client, userId, device))
      : null;
    if (subject === null) return this.refuse(operatorId, input.pin);

    // 2. L'essai est compté et VALIDÉ (COMMIT) avant l'appel au royaume : un refus ne l'annule pas.
    let outcome: string;
    try {
      outcome = await this.tenant.run(operatorId, async (client) => {
        const { rows } = await client.query<{ r: string }>(
          'SELECT begin_staff_pin_check($1::uuid, $2::uuid) AS r',
          [userId, device.deviceId],
        );
        return rows[0]?.r ?? 'REFUSED';
      });
    } catch (error) {
      if (isSqlError(error) && error.code === 'CL088') return this.refuse(operatorId, input.pin);
      throw error;
    }
    if (outcome !== 'OK') return this.refuse(operatorId, input.pin);

    // 3. « Direct grant » du client de session ; identifiant de connexion du miroir = `app_user.id` (R-15).
    let accessToken: string;
    try {
      accessToken = (await this.identity.passwordGrant('SESSION', userId, input.pin)).accessToken;
    } catch (error) {
      if (error instanceof TerminalIdentityError && error.kind === 'REJECTED')
        return this.failed(device, userId, audit);
      throw new ProblemException('SERVICE_UNAVAILABLE');
    }

    // 4. Jeton vérifié : émetteur ET clés du royaume des terminaux ; `sub` = miroir du caissier demandé.
    let verified;
    try {
      verified = await this.verifier.verifyStaffSession(accessToken);
    } catch (error) {
      if (error instanceof IdentityError && error.kind === 'UNAVAILABLE')
        throw new ProblemException('SERVICE_UNAVAILABLE');
      throw staffPinInvalid();
    }
    if (verified.subject !== subject || !verified.tokenId) throw staffPinInvalid();
    const jti = verified.tokenId;
    const expires = new Date(
      Math.min(verified.expiresAt.getTime(), Date.now() + STAFF_SESSION_MAX_MS - SESSION_MARGIN_MS),
    );

    // 5. Compteur remis à zéro, session liée au terminal en base, audit : même transaction.
    return tx.run(async (client) => {
      await client.query('SELECT staff_pin_check_ok($1::uuid)', [userId]);
      try {
        await client.query('SELECT staff_session_open($1, $2::uuid, $3::uuid, $4::timestamptz)', [
          jti,
          userId,
          device.deviceId,
          expires,
        ]);
      } catch (error) {
        if (isSqlError(error) && error.code === 'CL001') throw staffPinInvalid();
        throw error;
      }
      await this.audit.record(client, {
        ...audit,
        actorId: userId,
        operatorId,
        action: 'STAFF_SESSION_OPENED',
        objectType: 'user',
        objectId: userId,
        // Jamais le jeton ni le PIN.
        after: { device_id: device.deviceId, expires_at: expires.toISOString() },
      });
      return {
        access_token: accessToken,
        token_type: 'Bearer' as const,
        expires_at: expires.toISOString(),
      };
    });
  }

  /** Sujet du miroir d'un `CASHIER` ACTIF de l'événement du terminal ; `null` sinon (même issue pour tout cas). */
  private async cashierSubject(
    client: import('../../db/tenant-tx').TxClient,
    userId: string,
    device: DeviceContext,
  ): Promise<string | null> {
    const { rows } = await client.query<{ ok: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM role_assignment ra JOIN app_user u ON u.id = ra.user_id
          WHERE ra.user_id = $1::uuid AND ra.operator_id = $2::uuid AND ra.revoked_at IS NULL
            AND ra.role = 'CASHIER' AND ra.scope_type = 'EVENT' AND ra.scope_id = $3::uuid
            AND u.status = 'ACTIVE') AS ok`,
      [userId, device.operatorId, device.eventId],
    );
    if (rows[0]?.ok !== true) return null;
    const subject = await client.query<{ subject: string | null }>(
      'SELECT staff_mirror_subject($1::uuid) AS subject',
      [userId],
    );
    return subject.rows[0]?.subject ?? null;
  }

  /**
   * PIN faux : journal d'échec ; si ce faux est le 5e, le blocage (15 min, base) est audité `STAFF_LOCKED`. L'état
   * est lu en base (`staff_login_state`), jamais déduit d'un compteur du processus.
   */
  private async failed(device: DeviceContext, userId: string, audit: AuditContext): Promise<never> {
    await this.tenant
      .run(device.operatorId, async (client) => {
        const { rows } = await client.query<{ locked_until: Date | null }>(
          'SELECT locked_until FROM staff_login_state(ARRAY[$1::uuid])',
          [userId],
        );
        const locked = rows[0]?.locked_until ?? null;
        await this.audit.record(client, {
          ...audit,
          operatorId: device.operatorId,
          action: locked ? 'STAFF_LOCKED' : 'STAFF_PIN_FAILED',
          objectType: 'user',
          objectId: userId,
          after: { device_id: device.deviceId },
        });
      })
      .catch(() => undefined);
    throw staffPinInvalid();
  }

  /**
   * Refus qui n'a pas appelé le royaume : appel factice (compte inexistant) et deux lectures factices (le chemin d'un
   * PIN faux compte l'essai puis écrit le journal), résultats ignorés : même durée, aucun indice sur le caissier.
   */
  private async refuse(operatorId: string, pin: string): Promise<never> {
    for (let i = 0; i < 2; i += 1)
      await this.tenant
        .run(operatorId, (client) =>
          client.query('SELECT locked_until FROM staff_login_state(ARRAY[$1::uuid])', [
            randomUUID(),
          ]),
        )
        .catch(() => undefined);
    await this.identity.passwordGrant('SESSION', randomUUID(), pin).catch(() => undefined);
    throw staffPinInvalid();
  }
}
