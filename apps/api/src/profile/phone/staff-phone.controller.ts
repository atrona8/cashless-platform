// Vérification du numéro de la personne du personnel (contrat `requestStaffPhoneVerification`,
// `confirmStaffPhoneVerification`). Jeton du personnel (garde globale) ; l'identité vient du jeton,
// jamais du corps. Personne de la plateforme comprise : clé d'idempotence `plt:`, les fonctions de
// la base font le reste (E4).
import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { TEST_OTP_CODE_HEADER } from '../../customer-auth/otp-sender';
import { Idempotent } from '../../idempotency/idempotent.decorator';
import { isPlatformPerson } from '../../idempotency/platform-person';
import { requestPrincipal } from '../../identity/principal';
import { parsePhoneChangeRequest, parsePhoneConfirm } from './phone.dto';
import { StaffPhoneVerificationService } from './staff-phone-verification.service';

const scope = (req: Request): string => (isPlatformPerson(req) ? 'plt:' : 'bo:');
const subjectOf = (req: Request) => {
  const principal = requestPrincipal(req);
  return { userId: principal.userId, operatorId: principal.operatorId };
};

@Controller('staff/me/phone-verification')
export class StaffPhoneController {
  constructor(private readonly staff: StaffPhoneVerificationService) {}

  @Post()
  @HttpCode(202)
  @Idempotent({ scope, platform: 'principal', writes: false })
  async request(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body: unknown,
  ) {
    const input = parsePhoneChangeRequest(body);
    const { code, body: accepted } = await this.staff.request(subjectOf(req), input);
    if (this.staff.senderIsFake) res.setHeader(TEST_OTP_CODE_HEADER, code);
    return accepted;
  }

  @Post('confirm')
  @HttpCode(204)
  @Idempotent({ scope, platform: 'principal', writes: false })
  confirm(@Req() req: Request, @Body() body: unknown) {
    return this.staff.confirm(subjectOf(req), parsePhoneConfirm(body));
  }
}
