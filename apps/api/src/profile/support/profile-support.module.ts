// Lecture du profil par le support (mission K, WP08). Processus public seulement (coffre de la
// photo).
import { Module } from '@nestjs/common';
import { AuditModule } from '../../audit/audit.module';
import { TenantModule } from '../../organization/tenant/tenant.module';
import { OperatorProfileSupportController } from './operator-profile-support.controller';
import { ProfileSupportController } from './profile-support.controller';
import { ProfileSupportService } from './profile-support.service';

@Module({
  imports: [AuditModule, TenantModule],
  controllers: [ProfileSupportController, OperatorProfileSupportController],
  providers: [ProfileSupportService],
})
export class ProfileSupportModule {}
