// Guichet de retour (mission bracelets-nfc, WP16) : restitution et remise en stock, remplacement, perte et bracelet
// retrouvé. Plus de rendu d'espèces dues ni de remboursement partiel (ADR-302).
import { Module } from '@nestjs/common';
import { OnsiteApprovalModule } from '../../approval/onsite/onsite-approval.module';
import { ConfigResolverModule } from '../../configuration/config-resolver.module';
import { TenantModule } from '../../organization/tenant/tenant.module';
import { TapsModule } from '../taps/taps.module';
import { LifecycleModule } from './lifecycle.module';
import { LossController } from './loss.controller';
import { LossService } from './loss.service';
import { ReleaseController } from './release.controller';
import { ReleaseService } from './release.service';
import { ReplaceController } from './replace.controller';
import { ReplaceService } from './replace.service';

@Module({
  imports: [TenantModule, ConfigResolverModule, TapsModule, LifecycleModule, OnsiteApprovalModule],
  controllers: [ReleaseController, ReplaceController, LossController],
  providers: [ReleaseService, ReplaceService, LossService],
})
export class ReturnModule {}
