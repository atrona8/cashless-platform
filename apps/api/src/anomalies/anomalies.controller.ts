// `GET /anomalies` (`listAnomalies`) et `POST /anomalies/{anomaly_id}/classification` (`classifyAnomaly`),
// mission 11b WP07. Rôles : OPERATOR_ADMIN, ORGANIZER_ADMIN (contrôlés par le service, qui connaît la portée).
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { respondAccepted } from '../approval/approval.service';
import { auditContext } from '../audit/audit-context';
import {
  Idempotent,
  IdempotentTransaction,
  type IdempotentTx,
} from '../idempotency/idempotent.decorator';
import { requestPrincipal } from '../identity/principal';
import {
  parseClassification,
  parseListQuery,
  parseResolutionRequest,
  requireAnomalyId,
} from './anomalies.dto';
import { AnomaliesService } from './anomalies.service';
import { AnomalyScopeGuard } from './anomaly-scope.guard';
import { AnomalyResolutionActions } from './resolution/anomaly-resolution-action';
import { AnomalyResolutionGuard, resolutionOperator } from './resolution/anomaly-resolution.guard';

@Controller('anomalies')
export class AnomaliesController {
  constructor(
    private readonly anomalies: AnomaliesService,
    private readonly resolutions: AnomalyResolutionActions,
  ) {}

  @Get()
  list(@Req() req: Request, @Query() query: Record<string, unknown>) {
    return this.anomalies.list(req, parseListQuery(query));
  }

  @Post(':anomaly_id/classification')
  @HttpCode(200)
  @UseGuards(AnomalyScopeGuard) // rôle et portée avant la clé d'idempotence (voir la garde)
  @Idempotent({ scope: 'bo:' })
  classify(
    @Req() req: Request,
    @Param('anomaly_id') anomalyId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const input = parseClassification(body);
    const id = requireAnomalyId(anomalyId);
    return tx.run((client) => this.anomalies.classify(req, client, id, input.reason));
  }

  @Post(':anomaly_id/resolution/approval-requests')
  @HttpCode(202)
  @UseGuards(AnomalyResolutionGuard) // rôle, connexion récente et portée avant la clé
  @Idempotent({ scope: 'bo:' })
  requestResolution(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('anomaly_id') anomalyId: string,
    @Body() body: unknown,
    @IdempotentTransaction() tx: IdempotentTx,
  ) {
    const operatorId = resolutionOperator(req);
    const input = parseResolutionRequest(body);
    const id = requireAnomalyId(anomalyId);
    return tx.run(async (client) =>
      respondAccepted(
        res,
        await this.resolutions.request(client, operatorId, id, input, {
          principal: requestPrincipal(req),
          audit: auditContext(req),
        }),
      ),
    );
  }
}
