// Processus « maintenance » (mission hors-ligne-snapshots-lots, WP10, OP-N75) : purges des nonces de requête et des
// essais d'enrôlement des terminaux. Aucune route, des travailleurs lancés une fois (`--once`) ou à intervalle.
// Aucun port de clé (pas de KmsModule), aucun accès aux données métier : pool du rôle `cashless_maint` seul
// (db/maintenance-db.module.ts), sans PlatformTx. Mission 9b (WP12) : scellement, contrôles permanents et alertes.
import { Module } from '@nestjs/common';
import { MaintenanceDbModule } from '../db/maintenance-db.module';
import { DeviceMaintenanceModule } from '../device-identity/device-maintenance';
import { StaffMirrorReconcileModule } from '../identity/staff-mirror/staff-mirror-reconcile.worker';
import { EdgeMaintenanceModule } from '../edge/maintenance/edge-maintenance.module';
import { ClosingRemindersModule } from '../notifications/closing-reminders.worker';
import { ProfilePurgeModule } from '../profile/purge/profile-purge.worker';
import { ReceiptPurgeModule } from '../receipts/receipt-purge.worker';
import { SealingModule } from '../sealing/sealing.module';
import { RejectedBodyPurgeModule } from '../webhooks/rejected-body-purge.worker';
import { ControlsModule } from './controls/controls.module';
import { EnrollmentAlertsModule } from './controls/enrollment-alerts.worker';
import { PayoutDueModule } from './controls/payout-due.worker';
import { ProcessBaseModule } from './process-base';

@Module({
  imports: [
    MaintenanceDbModule,
    ProcessBaseModule,
    // Mission 9b (WP12) : transactions longues d'abord (cadence de 10 s), puis contrôles et scellement.
    ControlsModule,
    // Mission RS (WP15, ADR-413) : préparation des versements dus, tous les quarts d'heure.
    PayoutDueModule,
    SealingModule,
    DeviceMaintenanceModule,
    EdgeMaintenanceModule,
    // Mission 14m (WP05) : rappels de clôture (COM-08), `ops_issue_closing_reminders`.
    ClosingRemindersModule,
    // Mission RS (WP17) : échecs d'enrôlement au-delà du seuil d'un prestataire, une fois par
    // heure.
    EnrollmentAlertsModule,
    // Mission K (WP09) : purge des profils échus (`purge_expired_profiles`).
    ProfilePurgeModule,
    // Mission RS (WP07, ADR-417) : effacement des photos de reçus échues ; le stockage y est ouvert
    // en suppression seule, sans clé de chiffrement.
    ReceiptPurgeModule,
    // Mission E (WP05) : comptes miroirs du royaume des terminaux (`staff_mirror_reconcile`).
    StaffMirrorReconcileModule,
    // Mission AL (WP14, ADR-435) : contenu des notifications refusées effacé à 30 jours.
    RejectedBodyPurgeModule,
  ],
})
export class MaintenanceProcessModule {}
