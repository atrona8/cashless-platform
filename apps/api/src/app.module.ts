// Module racine : accès base, santé, idempotence, X-Request-Id, filtre problem+json, authentification OIDC et
// contexte de prestataire tiré de la personne authentifiée (IdentityModule).
import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AnomaliesModule } from './anomalies/anomalies.module';
import { MerchantsModule } from './merchants/merchants.module';
import { ApprovalModule } from './approval/approval.module';
import { ApprovalIssueModule } from './approval/issue/approval-issue.module';
import { AuditModule } from './audit/audit.module';
import { OperatorAuditReadModule } from './audit/operator-audit-read.module';
import { CashierAccessModule } from './identity/cashier-access/cashier-access.module';
import { StaffSessionModule } from './identity/staff-session/staff-session.module';
import { ConfigResolverModule } from './configuration/config-resolver.module';
import { ConfigurationCoreModule } from './configuration/configuration-core.module';
import { CustomerAuthModule } from './customer-auth/customer-auth.module';
import { CustomerIdentityModule } from './customer-identity/customer-identity.module';
import { devPspSimulationImports } from './dev/psp-simulation.module';
import { DbModule } from './db/db.module';
import { PublicDeviceIdentityModule } from './device-identity/device-identity.module';
import { DevicesModule } from './devices/devices.module';
import { DebitAuthorityModule } from './debit-authority/debit-authority.module';
import { IbanVaultModule } from './common/iban-vault';
import { ProfileVaultModule } from './profile/vault/profile-photo-vault';
import { ProfileSelfModule } from './profile/self/profile-self.module';
import { ProfileSupportModule } from './profile/support/profile-support.module';
import { AudienceStatsModule } from './profile/stats/audience-stats.module';
import { EventChartsModule } from './event-charts/event-charts.module';
import { ProblemFilter } from './errors/problem.filter';
import { EventsModule } from './events/events.module';
import { HealthModule } from './health/health.controller';
import { IdempotencyModule } from './idempotency/idempotency.module';
import { IdentityModule } from './identity/identity.module';
import { MediaPublicModule } from './media/media-public.module';
import { OperatorConsoleModule } from './operator-console/operator-console.module';
import { OperatorSettingsModule } from './operator-settings/operator-settings.module';
import { OfflineBatchesModule } from './offline/batches/offline-batches.module';
import { OfflineJournalModule } from './offline/journal/offline-journal.module';
import { OfflineSeqModule } from './offline/seq/offline-seq.module';
import { PaymentRequestsModule } from './payment-requests/payment-requests.module';
import { PaymentsModule } from './payments/payments.module';
import { CashSessionsModule } from './cash-sessions/cash-sessions.module';
import { OfflinePolicyModule } from './offline/policy/offline-policy.module';
import { PspConfigurationsModule } from './psp-configurations/psp-configurations.module';
import { PspModule } from './psp/psp.module';
import { ReversalsModule } from './reversals/reversals.module';
import { RoyaltyModule } from './royalty/royalty.module';
import { KycModule } from './kyc/kyc.module';
import { ReconciliationModule } from './reconciliation/reconciliation.module';
import { UsersModule } from './identity/users/users.module';
import { CashCorrectionsListModule } from './topups/corrections-list/cash-corrections-list.module';
import { DeskTopupModule } from './topups/desk/desk-topup.module';
import { DeskCorrectionModule } from './topups/correction/desk-correction.module';
import { OtherPaymentsModule } from './other-payments/other-payments.module';
import { PspTopupsModule } from './topups/psp/psp-topups.module';
import { ChargebacksModule } from './chargebacks/chargebacks.module';
import { ClosingModule } from './closing/closing.module';
import { PayoutsModule } from './payouts/payouts.module';
import { PspSettlementsModule } from './psp-settlements/psp-settlements.module';
import { SaleReversalRequestsModule } from './sale-reversal-requests/sale-reversal-requests.module';
import { NotificationsModule } from './notifications/notifications.module';
import { StandCallsModule } from './stand-calls/stand-calls.module';
import { StatementsModule } from './statements/statements.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { WhatsAppWebhookModule } from './whatsapp/whatsapp-webhook.module';
import { VendorPinModule } from './vendor-pin/vendor-pin.module';
import { VendorsModule } from './vendors/vendors.module';
import { MeModule } from './customer-app/me.module';
import { ProfilePhoneModule } from './profile/phone/profile-phone.module';
import { PhotoStoreModule } from './receipts/photo-store.module';
import { ReceiptsModule } from './receipts/receipts.module';
import { ReceiptVaultModule } from './receipts/receipt-vault';
import { RequestIdMiddleware } from './http/request-id.middleware';
import { PlatformModule } from './organization/platform/platform.module';
import { ClosedDaysModule } from './platform/closed-days/closed-days.module';
import { TenantModule } from './organization/tenant/tenant.module';
import { WorkerRegistry } from './processes/worker';

@Module({
  imports: [
    DbModule,
    // Mission durcissements-serveur (WP08) : coffre d'IBAN, anneau de clés lu en configuration.
    IbanVaultModule,
    // Mission K (WP05) : coffre de la photo du profil (OP-N326), processus public seulement.
    ProfileVaultModule,
    // Mission RS (WP07) : coffre des photos de reçus (OP-N324), processus public seulement.
    ReceiptVaultModule,
    // Mission RS (WP07, ADR-417) : stockage des photos, écrire et lire seulement.
    PhotoStoreModule,
    ReceiptsModule,
    HealthModule,
    IdempotencyModule,
    IdentityModule,
    AuditModule,
    UsersModule,
    ApprovalModule,
    ApprovalIssueModule,
    // Mission configuration-parties-evenements : cœur de la configuration, puis routes dans l'ordre des dépendances.
    ConfigurationCoreModule,
    PlatformModule,
    ClosedDaysModule,
    TenantModule,
    EventsModule,
    // Moteur d'écritures branché sur la configuration réelle (SqlConfigResolver).
    ConfigResolverModule,
    // Mission bracelets-nfc : identités du terminal et du festivalier (ports), puis les routes des bracelets servies
    // par l'API publique. Aucun port du service de clés n'est chargé ici (voir processes/public.module.ts).
    PublicDeviceIdentityModule,
    CustomerIdentityModule,
    MediaPublicModule,
    // Lectures de l'app festivalier (/me), servies avant la mission 10a (porteur, 10/11/2026).
    MeModule,
    // Mission K (WP06) : profil du festivalier et du personnel par eux-mêmes.
    ProfileSelfModule,
    // Mission K (WP08) : lecture du profil par le support, statistiques du public d'un événement.
    ProfileSupportModule,
    AudienceStatsModule,
    // Graphes d'un événement (mission 14o, ADR-409) : lectures seulement.
    EventChartsModule,
    // Authentification des festivaliers par code à usage unique (faux envoyeur jusqu'à la mission 12b).
    CustomerAuthModule,
    // Mission K (lot WP07) : téléphone vérifié par code (festivalier et personnel).
    ProfilePhoneModule,
    // Mission identite-enrolement-terminaux : routes des terminaux (enrôlement, jetons, configuration, back-office).
    DevicesModule,
    // Mission 5b : PIN des vendeurs (argon2 éprouvé au démarrage, sinon démarrage refusé).
    VendorPinModule,
    VendorsModule,
    PaymentsModule,
    ReversalsModule,
    KycModule,
    ReconciliationModule,
    PaymentRequestsModule,
    // Mission 6 : ports PSP et coffre, faux hors production seulement.
    PspModule,
    PspConfigurationsModule,
    CashSessionsModule,
    // Mission hors-ligne-snapshots-lots (lot WP14) : politique hors ligne et risque.
    OfflinePolicyModule,
    DeskTopupModule,
    DeskCorrectionModule,
    CashCorrectionsListModule,
    OtherPaymentsModule,
    PspTopupsModule,
    WebhooksModule,
    WhatsAppWebhookModule,
    ChargebacksModule,
    PayoutsModule,
    PspSettlementsModule,
    // Mission 14i (lot WP04) : redevance de la plateforme.
    RoyaltyModule,
    // Mission 7 (lot WP18) : réception des lots hors ligne.
    OfflineBatchesModule,
    // Mission 7 (lot WP20) : levée de trou de séquence et import du journal d'un terminal révoqué.
    OfflineSeqModule,
    OfflineJournalModule,
    // Mission passerelle-locale (lot WP11) : autorité de débit côté humains.
    DebitAuthorityModule,
    // Mission 9b (lot WP07) : étapes de clôture et soldes restants.
    ClosingModule,
    // Mission 9b (lot WP13) : relevés des parties, relevé du festivalier, export comptable.
    StandCallsModule,
    // Mission 14m (lot WP03) : demandes d'annulation hors délai (SUP-08).
    SaleReversalRequestsModule,
    // Mission 14m (lot WP05) : notifications du personnel (COM-08).
    NotificationsModule,
    StatementsModule,
    // Mission 11b (lot WP07) : liste et classement des anomalies du back-office.
    AnomaliesModule,
    MerchantsModule,
    // Mission 14f (lot WP03) : tableau de bord et grand livre de l'app du prestataire.
    OperatorConsoleModule,
    OperatorSettingsModule,
    // Mission 14m (lot WP09) : audit d'un prestataire par la plateforme (COM-06), code du caissier (ORG-12).
    OperatorAuditReadModule,
    CashierAccessModule,
    StaffSessionModule,
    // Simulation du paiement PSP : développement seulement, absente en production (OP-N121).
    ...devPspSimulationImports(),
  ],
  providers: [{ provide: APP_FILTER, useClass: ProblemFilter }, WorkerRegistry],
  exports: [IdentityModule],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('{*path}');
  }
}
