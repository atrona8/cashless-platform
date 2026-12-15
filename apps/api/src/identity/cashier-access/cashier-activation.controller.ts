// `POST /cashiers/{cashier_id}/activate` (`activateCashier`, mission E, WP07) : route du terminal
// du guichet
// (`TOPUP_DESK`), trois preuves du terminal, réponse `204` sans corps, jamais conservée
// (`transient`) : un renvoi de la
// même clé reçoit `409`. Le corps (code, PIN) ne sert qu'à l'activation.
import { Body, Controller, HttpCode, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { DeviceAuth } from '../../device-identity/device.guard';
import { assertDeviceMode, requestDevice } from '../../device-identity/device-identity.port';
import { deviceScope } from '../../idempotency/device-key';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../idempotency/idempotent.decorator';
import { deviceAudit } from '../../vendors/vendor-sessions.service';
import { CashierActivationService, parseCashierActivation } from './activate.service';

@Controller('cashiers')
export class CashierActivationController {
  constructor(private readonly activation: CashierActivationService) {}

  @Post(':cashier_id/activate')
  @HttpCode(204)
  @DeviceAuth()
  @Idempotent({ scope: deviceScope, transient: true, keyUuid: true })
  async activate(
    @Req() req: Request,
    @Param('cashier_id') cashierId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ): Promise<void> {
    const device = requestDevice(req);
    assertDeviceMode(device, ['TOPUP_DESK']);
    const input = parseCashierActivation(body);
    await this.activation.activate(device, cashierId, input, tx, deviceAudit(req, device));
  }
}
