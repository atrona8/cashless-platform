// Sessions de caisse et dépôt en banque (mission 6, lot WP08). Importé par AppModule (API publique seule).
// `ApprovalModule` est global ; `LifecycleModule` fournit `CounterAccess`.
import { Module } from '@nestjs/common';
import { ConfigResolverModule } from '../configuration/config-resolver.module';
import { LifecycleModule } from '../media/lifecycle/lifecycle.module';
import { TenantModule } from '../organization/tenant/tenant.module';
import { CashDepositController } from './cash-deposit.controller';
import { CashDepositActions } from './cash-deposit-action';
import { CashDepositListController } from './cash-deposit-list.controller';
import { CashDepositListService } from './cash-deposit-list.service';
import { CashSessionReadService } from './cash-session-read.service';
import { DeskDebtController, OperatorDeskDebtController } from './desk-debt.controller';
import { DeskDebtWriteoffActions } from './desk-debt-writeoff-action';
import { DeskDebtService } from './desk-debt.service';
import { CashSessionsController } from './cash-sessions.controller';
import { CashSessionsService } from './cash-sessions.service';
import { EventCashSessionsController } from './event-cash-sessions.controller';

@Module({
  imports: [ConfigResolverModule, TenantModule, LifecycleModule],
  controllers: [
    CashSessionsController,
    EventCashSessionsController,
    CashDepositController,
    CashDepositListController,
    DeskDebtController,
    OperatorDeskDebtController,
  ],
  providers: [
    CashSessionsService,
    CashSessionReadService,
    CashDepositActions,
    CashDepositListService,
    DeskDebtService,
    DeskDebtWriteoffActions,
  ],
})
export class CashSessionsModule {}
