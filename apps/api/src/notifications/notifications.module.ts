// Routes des notifications du personnel (mission 14m, WP05 ; COM-08). Chargé par l'API publique
// (`processes/public.module.ts`). Le travailleur des rappels est dans `closing-reminders.worker.ts` (processus
// `maintenance`) : ce module n'a aucun accès aux fonctions d'exploitation.
import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({ controllers: [NotificationsController], providers: [NotificationsService] })
export class NotificationsModule {}
