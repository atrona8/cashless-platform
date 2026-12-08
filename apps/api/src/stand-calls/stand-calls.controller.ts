// Routes du personnel des appels des stands (mission 14i, WP03) : `listEventStandCalls`, `getStandCall` (lecture :
// SUPERVISOR de l'événement, ORGANIZER_ADMIN de l'organisateur, OPERATOR_ADMIN), `takeStandCall`, `closeStandCall`
// (écriture : SUPERVISOR seul, de son événement ; première écriture de ce rôle, ADR-328). Hors périmètre : 404.
import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import type { Role } from '../identity/principal';
import { pageRequest, requireUuid } from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { parseStandCallClose, parseStandCallStatus } from './stand-calls.dto';
import { StandCallsService } from './stand-calls.service';

const READERS: readonly Role[] = ['SUPERVISOR', 'ORGANIZER_ADMIN', 'OPERATOR_ADMIN'];
const WRITERS: readonly Role[] = ['SUPERVISOR'];

@Controller()
export class StandCallsController {
  constructor(
    private readonly access: TenantAccess,
    private readonly calls: StandCallsService,
  ) {}

  @Get('events/:event_id/stand-calls')
  list(
    @Req() req: Request,
    @Param('event_id') eventId: string,
    @Query('status') status?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, READERS);
    const event = requireUuid(eventId);
    const filter = parseStandCallStatus(status);
    const page = pageRequest(cursor, limit);
    return this.access.read(actor, (client) => this.calls.list(client, actor, event, filter, page));
  }

  @Get('stand-calls/:call_id')
  get(@Req() req: Request, @Param('call_id') callId: string) {
    const actor = this.access.actor(req, READERS);
    const id = requireUuid(callId);
    return this.access.read(actor, (client) => this.calls.detail(client, actor, id));
  }

  @Post('stand-calls/:call_id/take')
  @HttpCode(200)
  @Idempotent({ scope: 'bo:' })
  take(
    @Req() req: Request,
    @Param('call_id') callId: string,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, WRITERS);
    const id = requireUuid(callId);
    return tx.run((client) => this.calls.take(client, actor, id));
  }

  @Post('stand-calls/:call_id/close')
  @HttpCode(200)
  @Idempotent({ scope: 'bo:' })
  close(
    @Req() req: Request,
    @Param('call_id') callId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const actor = this.access.actor(req, WRITERS);
    const id = requireUuid(callId);
    const outcome = parseStandCallClose(body);
    return tx.run((client) => this.calls.close(client, actor, id, outcome));
  }
}
