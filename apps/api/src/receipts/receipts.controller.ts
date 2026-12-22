// `getOtherPaymentReceipt` (mission RS, WP07 ; ADR-352). La photo n'est rendue qu'après la
// validation de la transaction qui porte la ligne d'audit ; jamais mise en cache.
import { Controller, Get, Param, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { requireUuid } from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { RECEIPT_READERS, ReceiptsService } from './receipts.service';

@Controller('other-payments')
export class ReceiptsController {
  constructor(
    private readonly access: TenantAccess,
    private readonly receipts: ReceiptsService,
  ) {}

  @Get(':other_payment_id/receipt')
  async receipt(
    @Req() req: Request,
    @Res() res: Response,
    @Param('other_payment_id') otherPaymentId: string,
  ): Promise<void> {
    const actor = this.access.actor(req, RECEIPT_READERS);
    const id = requireUuid(otherPaymentId);
    const photo = await this.access.read(actor, (client) => this.receipts.read(client, actor, id));
    res.status(200).set({
      'Content-Type': photo.mediaType,
      'Content-Length': String(photo.bytes.length),
      'Content-Disposition': 'inline',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    // `end` et non `send` : pas d'empreinte (ETag) du contenu.
    res.end(photo.bytes);
  }
}
