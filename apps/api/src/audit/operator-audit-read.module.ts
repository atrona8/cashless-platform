// Lecture croisée du journal d'audit d'un prestataire par la plateforme (mission 14m WP09 ; COM-06).
import { Module } from '@nestjs/common';
import { TenantModule } from '../organization/tenant/tenant.module';
import { OperatorAuditReadController } from './operator-audit-read.controller';
import { OperatorAuditReadService } from './operator-audit-read.service';

@Module({
  imports: [TenantModule],
  controllers: [OperatorAuditReadController],
  providers: [OperatorAuditReadService],
})
export class OperatorAuditReadModule {}
