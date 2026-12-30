// Lectures de l'app festivalier servies par l'API publique (voir me.service.ts pour les limites jusqu'à la 10a).
import { Module } from '@nestjs/common';
import { MeController } from './me.controller';
import { LostMediaService } from './lost-media.service';
import { MeService } from './me.service';
import { MyNotificationsController } from './my-notifications.controller';
import { MyNotificationsService } from './my-notifications.service';
import { MyPushTokensController } from './my-push-tokens.controller';

@Module({
  controllers: [MeController, MyNotificationsController, MyPushTokensController],
  providers: [MeService, LostMediaService, MyNotificationsService],
})
export class MeModule {}
