// Lectures du commerçant (mission 14m, WP08) et administrateurs du commerçant (mission AU, WP16). Importé par `AppModule`.
import { Module } from '@nestjs/common';
import { UsersModule } from '../identity/users/users.module';
import { TenantModule } from '../organization/tenant/tenant.module';
import { MerchantAdminsController } from './merchant-admins.controller';
import { MerchantAdminsService } from './merchant-admins.service';
import { MerchantsController } from './merchants.controller';
import { MerchantsService } from './merchants.service';

@Module({
  imports: [TenantModule, UsersModule],
  controllers: [MerchantsController, MerchantAdminsController],
  providers: [MerchantsService, MerchantAdminsService],
})
export class MerchantsModule {}
