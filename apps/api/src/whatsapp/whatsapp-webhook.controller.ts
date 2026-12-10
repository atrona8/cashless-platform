// Routes publiques du webhook de Meta (mission W) : `verifyWhatsAppWebhook` (GET) et `receiveWhatsAppWebhook` (POST).
// Aucune identité : l'authentification EST le jeton de vérification (GET) ou la signature du corps brut (POST), contrôlés
// par WhatsAppWebhookService avant tout traitement. Pas d'`@Idempotent` : l'idempotence est celle du corps (empreinte).
import { Controller, Get, HttpCode, Post, Query, Req, Res } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Public } from '../identity/public.decorator';
import { WhatsAppWebhookService, type WhatsAppWebhookResult } from './whatsapp-webhook.service';

@Controller('webhooks/whatsapp')
export class WhatsAppWebhookController {
  constructor(private readonly service: WhatsAppWebhookService) {}

  @Public()
  @Get()
  verify(
    @Query() query: Record<string, unknown>,
    @Res({ passthrough: true }) res: Response,
  ): string {
    const challenge = this.service.verify(query);
    res.type('text/plain');
    return challenge;
  }

  @Public()
  @Post()
  @HttpCode(200)
  receive(@Req() req: RawBodyRequest<Request>): Promise<WhatsAppWebhookResult> {
    return this.service.receive({ rawBody: req.rawBody, headers: req.headers });
  }
}
