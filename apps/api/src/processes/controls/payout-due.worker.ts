// Préparation des versements dus (mission RS, lot WP15 ; ADR-413 ; SPEC §11.4) : toutes les
// 15 minutes, `ops_prepare_due_payouts` sous le rôle `cashless_maint` (EXECUTE seul, aucun droit de
// table). Toute la règle (date due, six étapes de clôture, un seul versement par événement) est en
// base ; l'instant est celui de la base. Aucune écriture au grand livre. Seul le COMPTEUR est rendu
// et journalisé : ni montant, ni identifiant. Un passage en échec lève une alerte (CheckWorker).
import { Injectable, Logger, Module } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { TenantTx } from '../../db/tenant-tx';
import { ALARM_OPS_CONTROLS, OpsAlertsModule, type AlertItem } from '../ops-alerts';
import { WorkerRegistry } from '../worker';
import { CheckWorker } from './check-worker';

export const PAYOUT_DUE_INTERVAL_MS = 900_000;

@Injectable()
export class PayoutDueWorker extends CheckWorker {
  readonly name = 'payout-due';
  protected readonly code = ALARM_OPS_CONTROLS;
  protected readonly intervalMs = PAYOUT_DUE_INTERVAL_MS;
  private readonly logger = new Logger(PayoutDueWorker.name);

  constructor(registry: WorkerRegistry, tx: TenantTx, moduleRef: ModuleRef) {
    super(registry, tx, moduleRef);
  }

  protected async collect(): Promise<AlertItem[]> {
    const prepared = await this.tx.withoutTenant(async (client) => {
      const { rows } = await client.query<{ n: number }>(
        'SELECT ops_prepare_due_payouts(clock_timestamp()) AS n',
      );
      return Number(rows[0]!.n);
    });
    if (prepared > 0) this.logger.log(`${this.name} : ${prepared} versement(s) préparé(s)`);
    return [];
  }

  describe(): Promise<string[]> {
    return Promise.resolve([
      `${this.name} : préparation des versements dus (ops_prepare_due_payouts), ` +
        'tous les quarts d’heure',
    ]);
  }
}

@Module({ imports: [OpsAlertsModule], providers: [PayoutDueWorker] })
export class PayoutDueModule {}
