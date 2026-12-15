// Vendeurs et sessions de vendeur (mission 5b, lot WP09) : back-office, routes de terminal et garde
// de session (`VendorSessionGuard`, exportée pour les ventes, annulations et demandes QR).
// Importé par AppModule (API publique seule).
import { Module } from '@nestjs/common';
import { ConfigurationCoreModule } from '../configuration/configuration-core.module';
import { APP_CONFIG, type AppConfig } from '../config/config';
import { DeviceOnsiteApprovalGuard } from '../approval/onsite/device-onsite-approval';
import { TenantModule } from '../organization/tenant/tenant.module';
import { SessionLock } from '../db/session-lock';
import { BlockedVendorsController } from './blocked-vendors.controller';
import { BlockedVendorsService } from './blocked-vendors.service';
import { VENDOR_CODE_KEY, vendorCodeKey } from './vendor-codes';
import { VendorActivationController } from './vendor-activation.controller';
import { VendorActivationService } from './vendor-activation.service';
import { VendorPinClient } from './vendor-pin.client';
import { VendorSessionGuard } from './vendor-session-guard';
import { VendorSessionsController } from './vendor-sessions.controller';
import { VendorSessionsService } from './vendor-sessions.service';
import { VendorsController } from './vendors.controller';
import { VendorsService } from './vendors.service';

@Module({
  imports: [TenantModule, ConfigurationCoreModule],
  controllers: [
    VendorsController,
    VendorSessionsController,
    BlockedVendorsController,
    VendorActivationController,
  ],
  providers: [
    SessionLock,
    VendorPinClient,
    VendorsService,
    BlockedVendorsService,
    VendorSessionsService,
    VendorSessionGuard,
    VendorActivationService,
    DeviceOnsiteApprovalGuard,
    {
      provide: VENDOR_CODE_KEY,
      inject: [APP_CONFIG],
      useFactory: (config: Pick<AppConfig, 'production'>) =>
        vendorCodeKey(process.env, config.production),
    },
  ],
  exports: [VendorSessionGuard],
})
export class VendorsModule {}
