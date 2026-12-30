// Trace d'une demande de perte ou d'annulation refusée (mission PE, WP04 ; ADR-477). Écrite APRÈS
// l'annulation de la transaction de la demande, dans la sienne : code du refus et identifiants
// visés, jamais une donnée du payeur. Aucune écriture métier ici (comme le refus de correction de
// RE).
import { Injectable, Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { TenantTx } from '../db/tenant-tx';
import { resolveProblem } from '../errors/problem.filter';
import type { TenantActor } from '../organization/tenant/tenant-access';

export interface RefusedTarget {
  objectType: 'other_payment' | 'cash_session' | 'journal_transaction';
  objectId: string;
  ledgerId: string;
}

@Injectable()
export class OtherPaymentLossRefusals {
  private readonly logger = new Logger('OtherPaymentLossRefusal');

  constructor(
    private readonly tenant: TenantTx,
    private readonly audit: AuditService,
  ) {}

  /** Exécute la demande ; un refus (4xx) est tracé puis relancé tel quel. */
  async traced<T>(actor: TenantActor, target: RefusedTarget, work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      const { code, status } = resolveProblem(error);
      if (status < 500) await this.record(actor, target, code);
      throw error;
    }
  }

  private async record(actor: TenantActor, target: RefusedTarget, code: string): Promise<void> {
    try {
      await this.tenant.run(actor.operatorId, (client) =>
        this.audit.record(client, {
          ...actor.audit,
          actorRole: actor.role,
          operatorId: actor.operatorId,
          action: 'OTHER_PAYMENT_LOSS_REFUSED',
          objectType: target.objectType,
          objectId: target.objectId,
          after: { code, ledger_id: target.ledgerId },
        }),
      );
    } catch (failure) {
      this.logger.error(`refus de perte non tracé : ${resolveProblem(failure).code}`);
    }
  }
}
