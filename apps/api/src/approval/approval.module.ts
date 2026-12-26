// Double validation au back-office (mission identite-roles, WP08). Global : les modules des missions suivantes
// créent leurs demandes par ApprovalService.request et enregistrent leurs actions (registerApprovalActions).
import { Global, Module } from '@nestjs/common';
import { OnsiteApprovalModule } from './onsite/onsite-approval.module';
import { ApprovalActionRegistry } from './action-registry';
import { ApprovalTargets, PlatformApprovalGuard } from './approval-target';
import { ApprovalController } from './approval.controller';
import { ApprovalService } from './approval.service';

@Global()
@Module({
  imports: [OnsiteApprovalModule],
  controllers: [ApprovalController],
  providers: [ApprovalActionRegistry, ApprovalService, ApprovalTargets, PlatformApprovalGuard],
  exports: [ApprovalActionRegistry, ApprovalService],
})
export class ApprovalModule {}
