// Téléphone vérifié par code (mission K, WP07) : changement du numéro du festivalier et
// vérification du numéro du personnel. Le cœur du code à usage unique est celui de la connexion
// (`CustomerAuthModule` exporte le service).
import { Module } from '@nestjs/common';
import { CustomerAuthModule } from '../../customer-auth/customer-auth.module';
import { CustomerPhoneController } from './customer-phone.controller';
import { CustomerPhoneService } from './customer-phone.service';
import { StaffPhoneController } from './staff-phone.controller';
import { StaffPhoneVerificationService } from './staff-phone-verification.service';

@Module({
  imports: [CustomerAuthModule],
  controllers: [CustomerPhoneController, StaffPhoneController],
  providers: [CustomerPhoneService, StaffPhoneVerificationService],
})
export class ProfilePhoneModule {}
