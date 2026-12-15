// Session du caissier liée au terminal, blocage et déblocage (mission E, WP08).
import { Module } from '@nestjs/common';
import { TerminalIdentityModule } from '../staff-accounts/terminal-identity.module';
import { CashierUnlockController } from './cashier-unlock.controller';
import { CashierUnlockService } from './cashier-unlock.service';
import { StaffSessionController } from './staff-session.controller';
import { StaffSessionService } from './staff-session.service';

@Module({
  imports: [TerminalIdentityModule],
  controllers: [StaffSessionController, CashierUnlockController],
  providers: [StaffSessionService, CashierUnlockService],
})
export class StaffSessionModule {}
