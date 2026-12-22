// `getOtherPaymentReceipt` (mission RS, WP07 ; ADR-352, ADR-417). La photo n'est lue dans le
// stockage qu'après la validation de la transaction qui porte la ligne d'audit ; jamais en cache.
import { Controller, Get, Param, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ProblemException } from '../errors/problem';
import { logProblem } from '../errors/problem.filter';
import { requireUuid } from '../organization/platform/platform.dto';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { RECEIPT_READERS, ReceiptsService, ReceiptStorageError } from './receipts.service';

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
    const photo = await this.receipts.read(actor, id).catch((error: unknown) => {
      // Stockage injoignable : 503. Objet absent ou altéré : incident d'intégrité, 500.
      if (error instanceof ReceiptStorageError && error.reason === 'UNAVAILABLE') {
        // La raison au journal (sans clé d'objet) : le filtre n'écrirait que le code.
        logProblem(error, { code: 'SERVICE_UNAVAILABLE', status: 503 }, req);
        throw new ProblemException('SERVICE_UNAVAILABLE');
      }
      throw error;
    });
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
