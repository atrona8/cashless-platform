// `getPlatformSmsPolicy`, `setPlatformSmsPolicy` (mission AL, WP13 ; ADR-434 ; contrat A7). `PLATFORM_ADMIN`
// reconnecté, en lecture comme en écriture.
import { Body, Controller, Get, HttpCode, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { auditContext } from '../../audit/audit-context';
import { ProblemException } from '../../errors/problem';
import { pickLanguage } from '../../http/language';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../idempotency/idempotent.decorator';
import { requestPrincipal } from '../../identity/principal';
import { RequireRecentAuth } from '../../identity/recent-auth.guard';
import { Roles } from '../../identity/roles.decorator';
import { PlatformAccess } from '../../organization/platform/platform-access';
import { rejectSms } from './sms-account.dto';
import {
  SMS_OPERATOR_CHOICES,
  SmsPolicyService,
  type SmsOperatorChoice,
} from './sms-policy.service';

const PLATFORM = () => ({ type: 'PLATFORM' as const });

function parseSmsPolicy(body: unknown, req: Request): SmsOperatorChoice {
  const language = pickLanguage(req.header('Accept-Language'));
  if (body === null || typeof body !== 'object' || Array.isArray(body))
    throw new ProblemException('VALIDATION_FAILED', { status: 422 });
  const { sms_operator_choice: choice, ...unknown } = body as Record<string, unknown>;
  for (const key of Object.keys(unknown))
    rejectSms(language, key, 'sms_policy.unknown_field', 'sms_operator_choice');
  if (!SMS_OPERATOR_CHOICES.includes(choice as SmsOperatorChoice))
    rejectSms(
      language,
      'sms_operator_choice',
      'sms_policy.choice',
      SMS_OPERATOR_CHOICES.join(', '),
    );
  return choice as SmsOperatorChoice;
}

@Controller('platform/sms-policy')
export class SmsPolicyController {
  constructor(
    private readonly service: SmsPolicyService,
    private readonly access: PlatformAccess,
  ) {}

  @Get()
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  @RequireRecentAuth()
  get(@Req() req: Request) {
    return this.access.platform(req)((client) => this.service.read(client));
  }

  @Put()
  @HttpCode(200)
  @Roles(['PLATFORM_ADMIN'], PLATFORM)
  @RequireRecentAuth()
  @Idempotent({ scope: 'plt:', platform: true })
  put(@Req() req: Request, @Body() body: unknown, @IdempotentTransaction() tx: IdempotentTx) {
    const choice = parseSmsPolicy(body, req);
    const actor = { userId: requestPrincipal(req).userId, audit: auditContext(req) };
    return tx.run((client) => this.service.write(client, choice, actor));
  }
}
