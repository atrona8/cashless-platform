// Profil par soi-même (mission K, WP06) : festivalier (`/me/profile*`) et personnel
// (`/staff/me/profile*`). Processus public seulement : le coffre de la photo (`ProfileVaultModule`)
// n'existe que là.
import { Module } from '@nestjs/common';
import { CustomerProfileController } from './customer-profile.controller';
import { ProfileSelfService } from './profile-self.service';
import { StaffUserProfileController } from './staff-user-profile.controller';

@Module({
  controllers: [CustomerProfileController, StaffUserProfileController],
  providers: [ProfileSelfService],
})
export class ProfileSelfModule {}
