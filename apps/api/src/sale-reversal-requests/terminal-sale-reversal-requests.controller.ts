// Routes de terminal des demandes d'annulation hors délai (mission 14m, WP03 ; FR-001, FR-003) :
// `createSaleReversalRequest`, `listDeviceSaleReversalRequests`. Trois preuves du terminal (`@DeviceAuth()`) ; le terminal
// et son prestataire viennent de la requête authentifiée, jamais d'un identifiant du client. Écriture : clé d'idempotence
// UUID (portée `device:<device_id>:`), réponse jamais conservée (`transient`). Aucune route hors ligne.
import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { DeviceAuth } from '../device-identity/device.guard';
import { requestDevice } from '../device-identity/device-identity.port';
import { deviceScope } from '../idempotency/device-key';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import { pageRequest } from '../organization/platform/platform.dto';
import { deviceAudit } from '../vendors/vendor-sessions.service';
import {
  parseSaleReversalCreate,
  parseSaleReversalStatus,
  parseTransactionFilter,
} from './sale-reversal-requests.dto';
import { SaleReversalRequestsService } from './sale-reversal-requests.service';

@Controller('device/sale-reversal-requests')
export class TerminalSaleReversalRequestsController {
  constructor(private readonly requests: SaleReversalRequestsService) {}

  @Post()
  @DeviceAuth()
  @Idempotent({ scope: deviceScope, transient: true, keyUuid: true })
  create(@Req() req: Request, @Body() body: unknown, @IdempotentTransaction() tx: IdempotentTx) {
    const device = requestDevice(req);
    const input = parseSaleReversalCreate(body);
    return this.requests.create(device, input, tx, deviceAudit(req, device));
  }

  @Get()
  @DeviceAuth()
  list(
    @Req() req: Request,
    @Query('status') status?: string,
    @Query('transaction_id') transactionId?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const device = requestDevice(req);
    return this.requests.listForDevice(
      device,
      parseSaleReversalStatus(status),
      parseTransactionFilter(transactionId),
      pageRequest(cursor, limit),
    );
  }
}
