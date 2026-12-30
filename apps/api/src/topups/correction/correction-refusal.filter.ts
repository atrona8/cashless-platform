// Refus de la validation du superviseur levés par la GARDE du jeton (avant la route) : tracés à l'audit
// (FR-017, SPEC §11.2), puis rendus exactement comme par le filtre global. Les refus levés dans la route sont
// tracés par le service ; aucun des deux n'écrit de jeton ni de PIN.
import { Catch, Inject, Logger, type ArgumentsHost } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import type { Request } from 'express';
import { auditContext } from '../../audit/audit-context';
import { AuditService } from '../../audit/audit.service';
import { APP_CONFIG, type AppConfig } from '../../config/config';
import { TenantTx } from '../../db/tenant-tx';
import type { DeviceRequest } from '../../device-identity/device-identity.port';
import { ProblemFilter, resolveProblem } from '../../errors/problem.filter';
import { isUuid } from '../../organization/platform/platform.dto';

const APPROVAL_REFUSALS = ['APPROVAL_REQUIRED', 'APPROVAL_INVALID'];

@Catch()
export class CorrectionRefusalFilter extends ProblemFilter {
  private readonly logger = new Logger('CorrectionRefusal');

  constructor(
    @Inject(APP_CONFIG) config: AppConfig,
    moduleRef: ModuleRef,
    private readonly tx: TenantTx,
    private readonly audit: AuditService,
  ) {
    super(config, moduleRef);
  }

  override async catch(error: unknown, host: ArgumentsHost): Promise<void> {
    const req = host.switchToHttp().getRequest<Request>();
    const { code } = resolveProblem(error);
    const device = (req as DeviceRequest).device;
    if (device && APPROVAL_REFUSALS.includes(code)) {
      const actor = auditContext(req);
      const id = req.params.transaction_id;
      try {
        await this.tx.run(device.operatorId, (client) =>
          this.audit.record(client, {
            ...actor,
            origin: `device:${device.deviceId}`,
            operatorId: device.operatorId,
            action: 'CASH_TOPUP_CORRECTION_REFUSED',
            objectType: 'journal_transaction',
            objectId: isUuid(id) ? id : undefined,
            after: { code, cashier_id: actor.actorId, device_id: device.deviceId },
          }),
        );
      } catch (failure) {
        this.logger.error(`refus de correction non tracé : ${resolveProblem(failure).code}`);
      }
    }
    await super.catch(error, host);
  }
}
