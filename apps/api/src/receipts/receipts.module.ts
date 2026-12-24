// Photos des reçus « Autre » (mission RS, WP07). Importé par AppModule (API publique seule) ;
// `ReceiptVaultModule` et `AuditModule` sont globaux. `ReceiptsService` est exporté pour l'achat.
import { Module } from '@nestjs/common';
import { TenantAccess } from '../organization/tenant/tenant-access';
import { ReceiptsController } from './receipts.controller';
import { ReceiptsService } from './receipts.service';

@Module({
  controllers: [ReceiptsController],
  providers: [TenantAccess, ReceiptsService],
  exports: [ReceiptsService],
})
export class ReceiptsModule {}
