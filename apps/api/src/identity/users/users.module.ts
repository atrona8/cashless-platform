// Gestion des personnes du personnel et de leurs rôles (mission identite-roles, WP06) ; liste et retrait des
// administrateurs de la plateforme (mission 14k, WP03). `PlatformModule` fournit `PlatformAccess`.
import { Module } from '@nestjs/common';
import { PlatformModule } from '../../organization/platform/platform.module';
import { PlatformAdminsListController } from './platform-admins.list.controller';
import { PlatformAdminsController } from './platform-admins.controller';
import { PlatformAdminsService } from './platform-admins.service';
import { UserLifecycleController } from './user-lifecycle.controller';
import { UserLifecycleService } from './user-lifecycle.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { APP_CONFIG } from '../../config/config';
import { TerminalIdentityModule } from '../staff-accounts/terminal-identity.module';
import { createIdentityAccounts, IDENTITY_ACCOUNTS } from '../staff-accounts/identity-accounts';

@Module({
  imports: [PlatformModule, TerminalIdentityModule],
  controllers: [
    UsersController,
    UserLifecycleController,
    PlatformAdminsController,
    PlatformAdminsListController,
  ],
  providers: [
    UsersService,
    UserLifecycleService,
    PlatformAdminsService,
    { provide: IDENTITY_ACCOUNTS, inject: [APP_CONFIG], useFactory: createIdentityAccounts },
  ],
  exports: [UsersService, IDENTITY_ACCOUNTS],
})
export class UsersModule {}
