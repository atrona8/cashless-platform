// `unlockCashier` (mission E, WP08 ; interfaces.md §1.1 ; FR-014, NFR-001). Lève le blocage de 15 min d'un caissier
// SANS toucher à son PIN : `staff_unlock` remet le compteur de la base à zéro, puis le blocage de force brute du
// royaume des terminaux est levé (au mieux : un échec se rattrape, la base reste la première couche).
// Deux voies : (a) PERSONNE (`ORGANIZER_ADMIN` de l'organisateur de l'événement du caissier, `SUPERVISOR` de cet
// événement ; authentification récente) ; (b) TERMINAL avec `X-Approval-Token` (valideur = `SUPERVISOR` seul, jeton
// lié à l'action en base, consommé dans la même transaction). La personne bloquée ne se débloque jamais elle-même
// (`staff_unlock` revérifie l'auteur en base). Hors périmètre ou caissier inconnu : le même `404`.
import { Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import {
  consumeDeviceOnsiteApproval,
  deviceOnsiteState,
} from '../../approval/onsite/device-onsite-approval';
import { auditContext } from '../../audit/audit-context';
import { AuditService } from '../../audit/audit.service';
import { TenantTx } from '../../db/tenant-tx';
import { requestDevice, type DeviceRequest } from '../../device-identity/device-identity.port';
import { ProblemException } from '../../errors/problem';
import { isSqlError } from '../../errors/sqlstate-map';
import type { IdempotentTx } from '../../idempotency/idempotent.decorator';
import { isUuid } from '../../organization/platform/platform.dto';
import { requestPrincipal } from '../principal';
import { TERMINAL_IDENTITY, type TerminalIdentity } from '../staff-accounts/terminal-identity';

const PERSON_ROLES = ['ORGANIZER_ADMIN', 'SUPERVISOR'];

@Injectable()
export class CashierUnlockService {
  constructor(
    private readonly tenant: TenantTx,
    private readonly audit: AuditService,
    @Inject(TERMINAL_IDENTITY) private readonly identity: TerminalIdentity,
  ) {}

  async unlock(req: Request, cashierId: string, tx: IdempotentTx): Promise<void> {
    if (!isUuid(cashierId)) throw new ProblemException('NOT_FOUND');
    const target = cashierId.toLowerCase();
    const byDevice = (req as DeviceRequest).device !== undefined;
    let operatorId: string;
    if (byDevice) {
      operatorId = requestDevice(req).operatorId;
    } else {
      const principal = requestPrincipal(req);
      if (principal.operatorId === null) throw new ProblemException('FORBIDDEN');
      // Rôle tenu quelque part (403, indépendant de la cible) ; le périmètre exact est jugé par la base (404).
      if (!principal.assignments.some((a) => PERSON_ROLES.includes(a.role)))
        throw new ProblemException('FORBIDDEN');
      operatorId = principal.operatorId;
    }

    let subject: string | null = null;
    await tx.run(async (client) => {
      // Auteur : la personne connectée, ou le valideur du jeton (consommé ici, dans la transaction métier).
      if (byDevice && deviceOnsiteState(req).kind === 'none')
        throw new ProblemException('APPROVAL_REQUIRED', { status: 403 });
      const actor = byDevice
        ? await consumeDeviceOnsiteApproval(client, req, this.audit, {
            vendorSessionId: null,
            targetId: target,
          })
        : requestPrincipal(req).userId;
      try {
        await client.query('SELECT staff_unlock($1::uuid, $2::uuid)', [target, actor]);
      } catch (error) {
        // Même 404 pour : inconnu, hors périmètre, soi-même (aucun oracle).
        if (isSqlError(error) && error.code === 'CL001') throw new ProblemException('NOT_FOUND');
        throw error;
      }
      subject =
        (
          await client.query<{ subject: string | null }>(
            'SELECT staff_mirror_subject($1::uuid) AS subject',
            [target],
          )
        ).rows[0]?.subject ?? null;
      await this.audit.record(client, {
        ...auditContext(req),
        ...(byDevice ? { actorId: null, origin: `device:${requestDevice(req).deviceId}` } : {}),
        operatorId,
        action: 'CASHIER_UNLOCKED',
        objectType: 'user',
        objectId: target,
        approverId: byDevice ? actor : null,
        after: { unlocked_by: actor },
      });
    });
    // Au mieux, hors transaction : un échec laisse le blocage du royaume (seuil plus haut que celui de la base).
    if (subject) await this.identity.clearBruteForce(subject).catch(() => undefined);
  }
}
