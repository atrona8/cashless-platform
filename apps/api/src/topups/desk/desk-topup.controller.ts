// `POST /topups/desk` (`createDeskTopup` ; mission 6 puis RS WP08) : terminal `TOPUP_DESK` ET personne
// `CASHIER`/`SUPERVISOR` (`X-Staff-Authorization`), clé `<série>:<seq>` contrôlée avant la réservation.
// `X-Approval-Token` facultatif ici : la base l'exige au-delà du seuil du superviseur ; présenté, il est toujours
// vérifié puis consommé. La caution due est prise APRÈS la validation du crédit, dans une transaction distincte.
import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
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
import { DeskTopupService } from './desk-topup.service';

@Controller('topups/desk')
export class DeskTopupController {
  constructor(private readonly topups: DeskTopupService) {}

  @Post()
  @HttpCode(201)
  // Garde du jeton après celle du terminal (décorateurs appliqués de bas en haut) : portée = son événement.
  @RequiresOnsiteApproval({
    operationId: 'createDeskTopup',
    role: 'SUPERVISOR',
    optional: true,
    scope: (req) => ({ type: 'EVENT', id: requestDevice(req).eventId ?? '' }),
  })
  @CounterAuth()
  @Idempotent({ scope: deviceScope, deviceSeq: true })
  async create(
    @Req() req: Request,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const done = await this.topups.create(
      {
        req,
        device: requestDevice(req),
        seq: requestDeviceSeq(req),
        key: req.header('Idempotency-Key')!,
        body,
        language: pickLanguage(req.header('Accept-Language')),
      },
      tx,
    );
    // Crédit validé (COMMIT fait par `tx.run`) : la caution due se prend maintenant, ailleurs.
    await this.topups.afterCredit(done.operatorId, done.mediaId, done.audit);
    return done.result;
  }
}
