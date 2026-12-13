// Changement du numéro du festivalier (contrat `requestMyPhoneChange`, `confirmMyPhoneChange`).
// Jeton du festivalier (`@CustomerAuth()`). Le code n'est jamais dans la réponse : seul le FAUX
// envoyeur, interdit en production, le rend en en-tête de test (même règle que la connexion).
import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { TEST_OTP_CODE_HEADER } from '../../customer-auth/otp-sender';
import { requestCustomer } from '../../customer-identity/customer-identity.port';
import { CustomerAuth } from '../../customer-identity/customer.guard';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../idempotency/idempotent.decorator';
import { parsePhoneChangeRequest, parsePhoneConfirm } from './phone.dto';
import { CustomerPhoneService } from './customer-phone.service';

const scope = (req: Request): string => `app:${requestCustomer(req).customerId}:`;

@Controller('me/phone-change')
export class CustomerPhoneController {
  constructor(private readonly phone: CustomerPhoneService) {}

  @Post()
  @HttpCode(202)
  @CustomerAuth()
  @Idempotent({ scope })
  async request(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const input = parsePhoneChangeRequest(body);
    const { code, body: accepted } = await this.phone.request(requestCustomer(req), input, tx);
    if (this.phone.senderIsFake) res.setHeader(TEST_OTP_CODE_HEADER, code);
    return accepted;
  }

  @Post('confirm')
  @HttpCode(204)
  @CustomerAuth()
  @Idempotent({ scope })
  confirm(@Req() req: Request, @Body() body: unknown, @IdempotentTransaction() tx: IdempotentTx) {
    return this.phone.confirm(requestCustomer(req), parsePhoneConfirm(body), tx);
  }
}
