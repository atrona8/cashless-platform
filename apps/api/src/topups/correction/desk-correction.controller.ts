// `POST /topups/desk/{transaction_id}/correction` (`correctDeskTopup` ; mission RE, lot WP04 ; ADR-475) :
// terminal `TOPUP_DESK` ET caissier (`X-Staff-Authorization`), clé `<série>:<seq>`, et `X-Approval-Token` d'un
// `SUPERVISOR` de l'événement TOUJOURS exigé (jamais facultatif), lié au chemin et au corps entiers.
import { Body, Controller, HttpCode, Param, Post, Req, UseFilters } from '@nestjs/common';
import type { Request } from 'express';
import { RequiresOnsiteApproval } from '../../approval/onsite/onsite-approval';
import { requestDevice } from '../../device-identity/device-identity.port';
import { pickLanguage } from '../../http/language';
import { deviceScope, requestDeviceSeq } from '../../idempotency/device-key';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../../idempotency/idempotent.decorator';
import { CounterAuth } from '../../media/lifecycle/counter-access';
import { CorrectionRefusalFilter } from './correction-refusal.filter';
import { DeskCorrectionService } from './desk-correction.service';

@Controller('topups/desk')
export class DeskCorrectionController {
  constructor(private readonly corrections: DeskCorrectionService) {}

  @Post(':transaction_id/correction')
  @HttpCode(201)
  @UseFilters(CorrectionRefusalFilter)
  // Garde du jeton après celle du terminal (décorateurs appliqués de bas en haut) : portée = son événement.
  @RequiresOnsiteApproval({
    operationId: 'correctDeskTopup',
    role: 'SUPERVISOR',
    scope: (req) => ({ type: 'EVENT', id: requestDevice(req).eventId ?? '' }),
  })
  @CounterAuth()
  @Idempotent({ scope: deviceScope, deviceSeq: true })
  async correct(
    @Req() req: Request,
    @Param('transaction_id') transactionId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const device = requestDevice(req);
    const done = await this.corrections.correct(
      {
        req,
        device,
        seq: requestDeviceSeq(req),
        key: req.header('Idempotency-Key')!,
        transactionId,
        body,
        authorityEpoch: req.header('X-Authority-Epoch'),
        language: pickLanguage(req.header('Accept-Language')),
      },
      tx,
    );
    if (done.result.corrected_transaction_id !== null)
      await this.corrections.afterCorrection(device.operatorId, done.mediaId, done.audit);
    return done.result;
  }
}
