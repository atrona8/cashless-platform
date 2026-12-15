// `POST /staff-sessions` (`createStaffSession`, mission E, WP08) : route du terminal du guichet (`TOPUP_DESK`), trois
// preuves du terminal. Un essai de PIN à la fois par terminal (verrou en base, `429 RATE_LIMITED` sinon, pris AVANT
// l'idempotence). Réponse `201` TRANSITOIRE : le jeton est un secret, jamais conservé ni rejoué (un renvoi de la même
// clé reçoit `409`). Le PIN n'entre dans l'empreinte de la requête que sous un dérivé argon2id (ADR-126).
import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { DeviceAuth } from '../../device-identity/device.guard';
import { assertDeviceMode, requestDevice } from '../../device-identity/device-identity.port';
import { deviceScope } from '../../idempotency/device-key';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../idempotency/idempotent.decorator';
import { RequestLock } from '../../idempotency/request-lock';
import { PIN_ATTEMPT_REQUEST_LOCK } from '../../vendors/pin-attempt-lock';
import { deviceAudit } from '../../vendors/vendor-sessions.service';
import { parseStaffSessionCreate, StaffSessionService } from './staff-session.service';

@Controller('staff-sessions')
export class StaffSessionController {
  constructor(private readonly sessions: StaffSessionService) {}

  @Post()
  @HttpCode(201)
  @DeviceAuth()
  @RequestLock(PIN_ATTEMPT_REQUEST_LOCK)
  @Idempotent({
    scope: deviceScope,
    transient: true,
    keyUuid: true,
    pinFields: ['pin'],
    nonFinal: ['RATE_LIMITED'],
  })
  create(@Req() req: Request, @Body() body: unknown, @IdempotentTransaction() tx: IdempotentTx) {
    const device = requestDevice(req);
    assertDeviceMode(device, ['TOPUP_DESK']);
    const input = parseStaffSessionCreate(body);
    return this.sessions.open(device, input, tx, deviceAudit(req, device));
  }
}
