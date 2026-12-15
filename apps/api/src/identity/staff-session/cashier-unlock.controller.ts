// `POST /cashiers/{cashier_id}/unlock` (`unlockCashier`, mission E, WP08) : personne (back-office) OU terminal avec
// `X-Approval-Token` (act = `unlockCashier`, valideur `SUPERVISOR` seul). Garde exclusive terminal/personne, sans
// repli. Le contrat répond `204`. Clé d'idempotence : `<serial>:<seq>` du terminal, ou UUID de la personne.
import {
  Controller,
  HttpCode,
  Injectable,
  Param,
  Post,
  Req,
  UseGuards,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { RequiresDeviceOnsiteApproval } from '../../approval/onsite/device-onsite-approval';
import type { TxClient } from '../../db/tenant-tx';
import { DeviceOrCallerAuth } from '../../device-identity/device-or-caller.guard';
import { requestDevice, type DeviceRequest } from '../../device-identity/device-identity.port';
import { ProblemException } from '../../errors/problem';
import { deviceScope } from '../../idempotency/device-key';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../idempotency/idempotent.decorator';
import { isUuid } from '../../organization/platform/platform.dto';
import { RecentAuthGuard } from '../recent-auth.guard';
import { CashierUnlockService } from './cashier-unlock.service';

/** Portée du valideur : l'événement du terminal, à condition que le caissier visé y soit `CASHIER` (sinon 404). */
async function cashierEvent(req: Request, client: TxClient) {
  const device = requestDevice(req);
  const id = req.params.cashier_id;
  if (!device.eventId || !isUuid(id)) throw new ProblemException('NOT_FOUND');
  const { rows } = await client.query<{ ok: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM role_assignment ra
                     WHERE ra.user_id = $1::uuid AND ra.role = 'CASHIER' AND ra.scope_type = 'EVENT'
                       AND ra.scope_id = $2::uuid AND ra.revoked_at IS NULL) AS ok`,
    [id, device.eventId],
  );
  if (rows[0]?.ok !== true) throw new ProblemException('NOT_FOUND');
  return { type: 'EVENT' as const, id: device.eventId };
}

/** Réauthentification récente de la PERSONNE seulement, avant l'idempotence (aucune clé consommée) ; le terminal en est dispensé. */
@Injectable()
export class PersonRecentAuthGuard extends RecentAuthGuard {
  override canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<DeviceRequest>();
    return req.device ? true : super.canActivate(context);
  }
}

@Controller('cashiers')
export class CashierUnlockController {
  constructor(private readonly unlocks: CashierUnlockService) {}

  @Post(':cashier_id/unlock')
  @HttpCode(204)
  @RequiresDeviceOnsiteApproval({
    operationId: 'unlockCashier',
    role: 'SUPERVISOR',
    scope: cashierEvent,
  })
  @UseGuards(PersonRecentAuthGuard)
  @DeviceOrCallerAuth({ other: 'person' })
  @Idempotent({
    scope: (req) => ((req as DeviceRequest).device ? deviceScope(req) : 'bo:'),
    deviceSeq: 'when-device',
    keyUuid: 'without-device',
  })
  async unlock(
    @Req() req: Request,
    @Param('cashier_id') cashierId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ): Promise<void> {
    await this.unlocks.unlock(req, cashierId, tx);
  }
}
