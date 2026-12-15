// Émission du jeton d'approbation sur terminal (mission E, WP10).
import { Module } from '@nestjs/common';
import { TerminalIdentityModule } from '../../identity/staff-accounts/terminal-identity.module';
import { ApprovalTokenController } from './approval-token.controller';
import { ApprovalTokenService } from './approval-token.service';

@Module({
  imports: [TerminalIdentityModule],
  controllers: [ApprovalTokenController],
  providers: [ApprovalTokenService],
})
export class ApprovalIssueModule {}
