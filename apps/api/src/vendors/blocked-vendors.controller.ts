// Route du back-office `listEventBlockedVendors` (mission 14h, WP03) : vendeurs bloqués d'un événement.
// Rôles : `OPERATOR_ADMIN`, `SUPERVISOR` (événement de son rattachement `EVENT`) ; autre rôle : 403 ; hors
// portée : 404. Lecture seule : aucun déblocage ici (le déblocage reste `setVendorPin`).
import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { Role } from '../identity/principal';
import { requireUuid } from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { BlockedVendorsService, parseBlockedVendorPage } from './blocked-vendors.service';

const BLOCKED_VENDOR_READERS: readonly Role[] = ['OPERATOR_ADMIN', 'SUPERVISOR'];

@Controller()
export class BlockedVendorsController {
  constructor(
    private readonly access: TenantAccess,
    private readonly blocked: BlockedVendorsService,
  ) {}

  @Get('events/:event_id/blocked-vendors')
  list(
    @Req() req: Request,
    @Param('event_id') eventId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const actor = this.access.actor(req, BLOCKED_VENDOR_READERS);
    const event = requireUuid(eventId);
    const page = parseBlockedVendorPage(cursor, limit);
    return this.access.read(actor, (client) => this.blocked.list(client, actor, event, page));
  }
}
