// Webhook de Meta (mission W). Importé par AppModule (processus public seulement) ; le pont des accusés vient de
// `WhatsAppModule`, partagé avec la chaîne du code festivalier.
import { Module } from '@nestjs/common';
import { WhatsAppModule } from './whatsapp.module';
import { WhatsAppWebhookController } from './whatsapp-webhook.controller';
import { WhatsAppWebhookService } from './whatsapp-webhook.service';

@Module({
  imports: [WhatsAppModule],
  controllers: [WhatsAppWebhookController],
  providers: [WhatsAppWebhookService],
})
export class WhatsAppWebhookModule {}
