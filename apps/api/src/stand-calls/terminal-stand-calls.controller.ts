// Routes de terminal des appels des stands (mission 14i, WP03) : `createStandCall`, `getCurrentStandCall`,
// `cancelStandCall`. Trois preuves du terminal (`@DeviceAuth()`) ; le terminal et son prestataire viennent de la
// requête authentifiée (`requestDevice`), jamais d'un identifiant du client. Écritures : clé d'idempotence UUID
// (portée `device:<device_id>:`), réponse jamais conservée (`transient`), comme `vendor-sessions`.
import { Body, Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { DeviceAuth } from '../device-identity/device.guard';
import { requestDevice } from '../device-identity/device-identity.port';
import { deviceScope } from '../idempotency/device-key';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import { deviceAudit } from '../vendors/vendor-sessions.service';
import { parseStandCallCreate } from './stand-calls.dto';
import { StandCallsService } from './stand-calls.service';

@Controller('device/stand-calls')
export class TerminalStandCallsController {
  constructor(private readonly calls: StandCallsService) {}

  @Post()
  @DeviceAuth()
  @Idempotent({ scope: deviceScope, transient: true, keyUuid: true })
  create(@Req() req: Request, @Body() body: unknown, @IdempotentTransaction() tx: IdempotentTx) {
    const device = requestDevice(req);
    const input = parseStandCallCreate(body);
    return this.calls.create(device, input, tx);
  }

  @Get('current')
  @DeviceAuth()
  current(@Req() req: Request) {
    return this.calls.current(requestDevice(req));
  }

  @Post('current/cancel')
  @HttpCode(200)
  @DeviceAuth()
  @Idempotent({ scope: deviceScope, transient: true, keyUuid: true })
  cancel(@Req() req: Request, @IdempotentTransaction() tx: IdempotentTx) {
    const device = requestDevice(req);
    return this.calls.cancel(device, tx, deviceAudit(req, device));
  }
}
