// `POST /approval-tokens` (`createApprovalToken`, mission E, WP10) : terminal seul (`@DeviceAuth()`), session du
// caissier facultative (`X-Staff-Authorization`). Réponse TRANSITOIRE (le jeton est un secret : jamais conservé ni
// rejoué par l'idempotence) ; le PIN n'entre dans l'empreinte de la requête que sous un dérivé argon2id (ADR-126).
import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { DeviceAuth } from '../../device-identity/device.guard';
import { requestDevice } from '../../device-identity/device-identity.port';
import { deviceScope } from '../../idempotency/device-key';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../idempotency/idempotent.decorator';
import { StaffToken } from '../../identity/staff-token.decorator';
import { ApprovalTokenService } from './approval-token.service';

@Controller('approval-tokens')
export class ApprovalTokenController {
  constructor(private readonly tokens: ApprovalTokenService) {}

  @Post()
  @HttpCode(201)
  @DeviceAuth()
  @StaffToken()
  @Idempotent({ scope: deviceScope, transient: true, keyUuid: true, pinFields: ['pin'] })
  create(@Req() req: Request, @Body() body: unknown, @IdempotentTransaction() tx: IdempotentTx) {
    return this.tokens.create(req, requestDevice(req), body, tx);
  }
}
