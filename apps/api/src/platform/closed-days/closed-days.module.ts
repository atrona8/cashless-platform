// Jours fermés (mission 14i, WP05) : routes de plateforme du calendrier. Le module réutilise `PlatformAccess` de
// `PlatformModule` (transaction du rôle de la plateforme) ; aucune lecture ni écriture par le rôle applicatif.
import { Module } from '@nestjs/common';
import { PlatformModule } from '../../organization/platform/platform.module';
import { ClosedDaysController } from './closed-days.controller';
import { ClosedDaysService } from './closed-days.service';

@Module({
  imports: [PlatformModule],
  controllers: [ClosedDaysController],
  providers: [ClosedDaysService],
})
export class ClosedDaysModule {}
