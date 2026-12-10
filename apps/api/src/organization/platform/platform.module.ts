// Routes de plateforme (mission configuration-parties-evenements, WP07) : profils de législation, prestataires,
// contrat et redevances de plateforme, configuration de niveau plateforme, et leurs deux actions à deux personnes.
// Seul module (avec db/, idempotency/ et approval/) à passer par la transaction de la plateforme.
import { Module } from '@nestjs/common';
import { AuditReadController } from '../../audit/audit-read.controller';
import { AuditReadService } from '../../audit/audit-read.service';
import { JurisdictionService } from '../../configuration/jurisdiction.service';
import { PlatformConfigController } from '../../configuration/platform-config.controller';
import { IdentitySettingsController } from './identity-settings.controller';
import { IdentitySettingsService } from './identity-settings.service';
import { JurisdictionController } from './jurisdiction.controller';
import { OperatorsController } from './operators.controller';
import { OperatorsService } from './operators.service';
import { PlatformLedgerController } from './platform-ledger.controller';
import { PlatformLedgerService } from './platform-ledger.service';
import { PlatformOverviewController } from './platform-overview.controller';
import { PlatformOverviewService } from './platform-overview.service';
import { PlatformAccess } from './platform-access';
import { PlatformApprovalActions } from './platform-approval-actions';

@Module({
  controllers: [
    AuditReadController,
    IdentitySettingsController,
    JurisdictionController,
    OperatorsController,
    PlatformConfigController,
    PlatformLedgerController,
    PlatformOverviewController,
  ],
  providers: [
    AuditReadService,
    IdentitySettingsService,
    PlatformAccess,
    PlatformLedgerService,
    PlatformOverviewService,
    OperatorsService,
    JurisdictionService,
    PlatformApprovalActions,
  ],
  exports: [PlatformAccess, OperatorsService, JurisdictionService],
})
export class PlatformModule {}
