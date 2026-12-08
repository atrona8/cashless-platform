// Lectures du prestataire pour son back-office (mission 14f, WP03 ; interfaces.md §3) : tableau de bord et grand
// livre partiel de l'application cliente. Lecture seule ; rôle OPERATOR_ADMIN ; cloisonnement par prestataire.
import { Module } from '@nestjs/common';
import { TenantModule } from '../organization/tenant/tenant.module';
import { OperatorAppLedgerController } from './operator-app-ledger.controller';
import { OperatorAppLedgerService } from './operator-app-ledger.service';
import { OperatorDashboardController } from './operator-dashboard.controller';
import { OperatorDashboardService } from './operator-dashboard.service';

@Module({
  imports: [TenantModule],
  controllers: [OperatorDashboardController, OperatorAppLedgerController],
  providers: [OperatorDashboardService, OperatorAppLedgerService],
})
export class OperatorConsoleModule {}
