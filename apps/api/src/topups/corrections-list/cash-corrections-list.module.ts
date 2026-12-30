// Liste des corrections de recharges en espèces (mission RE, lot WP07). Importé par AppModule.
import { Module } from '@nestjs/common';
import { TenantModule } from '../../organization/tenant/tenant.module';
import { CashCorrectionsListController } from './cash-corrections-list.controller';
import { CashCorrectionsListService } from './cash-corrections-list.service';

@Module({
  imports: [TenantModule],
  controllers: [CashCorrectionsListController],
  providers: [CashCorrectionsListService],
})
export class CashCorrectionsListModule {}
