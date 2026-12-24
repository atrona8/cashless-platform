// Échecs d'enrôlement au-delà du seuil d'alerte d'un prestataire (mission RS, WP17 ; FR-404,
// SPECIFICATION §4.2,
// §12.2), une fois par heure (`ops_enrollment_failure_alerts`, heure de la base). Une alerte par
// prestataire
// (identifiant et compteurs, jamais de code, d'adresse ni de numéro de série). Alarme 10. Le
// prestataire, lui, voit
// `ENROLLMENT_FAILURES` à son tableau de bord.
import { Injectable, Module } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { TenantTx } from '../../db/tenant-tx';
import { ALARM_OPS_CONTROLS, OpsAlertsModule, type AlertItem } from '../ops-alerts';
import { WorkerRegistry } from '../worker';
import { CheckWorker } from './check-worker';

export const ENROLLMENT_ALERTS_INTERVAL_MS = 3_600_000;

@Injectable()
export class EnrollmentAlertsWorker extends CheckWorker {
  readonly name = 'enrollment-failures';
  protected readonly code = ALARM_OPS_CONTROLS;
  protected readonly intervalMs = ENROLLMENT_ALERTS_INTERVAL_MS;

  constructor(registry: WorkerRegistry, tx: TenantTx, moduleRef: ModuleRef) {
    super(registry, tx, moduleRef);
  }

  protected async collect(): Promise<AlertItem[]> {
    const rows = await this.tx.withoutTenant(async (client) => {
      const { rows: found } = await client.query<{
        operator_id: string;
        failures: number;
        threshold: number;
      }>('SELECT operator_id, failures, threshold FROM ops_enrollment_failure_alerts()');
      return found;
    });
    return rows.map((row) => ({
      key: row.operator_id,
      detail: {
        worker: this.name,
        operator_id: row.operator_id,
        failures: row.failures,
        threshold: row.threshold,
      },
    }));
  }

  describe(): Promise<string[]> {
    return Promise.resolve([
      `${this.name} : échecs d'enrôlement de l'heure au-delà du seuil du prestataire, une fois par heure`,
    ]);
  }
}

@Module({ imports: [OpsAlertsModule], providers: [EnrollmentAlertsWorker] })
export class EnrollmentAlertsModule {}
