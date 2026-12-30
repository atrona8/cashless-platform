// `/me/push-tokens/{installation_id}` (mission RE, WP06 ; ADR-476) : enregistrement et retrait du
// jeton d'un téléphone. 204 sans corps : le registre d'idempotence ne garde que l'empreinte HMAC de
// la demande, jamais le jeton.
import { Body, Controller, Delete, HttpCode, Param, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import { CustomerAuth } from '../customer-identity/customer.guard';
import { requestCustomer } from '../customer-identity/customer-identity.port';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import { MyNotificationsService } from './my-notifications.service';
import { parseInstallationId, parsePushToken } from './push-token.dto';

const scope = (req: Request): string => `app:${requestCustomer(req).customerId}:`;

@Controller('me/push-tokens')
export class MyPushTokensController {
  constructor(private readonly notifications: MyNotificationsService) {}

  @Put(':installation_id')
  @HttpCode(204)
  @CustomerAuth()
  @Idempotent({ scope })
  async register(
    @Req() req: Request,
    @Param('installation_id') installationId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ): Promise<void> {
    const customer = requestCustomer(req);
    const installation = parseInstallationId(installationId);
    const input = parsePushToken(body);
    await tx.run((client) =>
      this.notifications.registerToken(client, customer, installation, input),
    );
  }

  @Delete(':installation_id')
  @HttpCode(204)
  @CustomerAuth()
  @Idempotent({ scope })
  async remove(
    @Req() req: Request,
    @Param('installation_id') installationId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ): Promise<void> {
    const customer = requestCustomer(req);
    const installation = parseInstallationId(installationId);
    await tx.run((client) => this.notifications.deleteToken(client, customer, installation));
  }
}
