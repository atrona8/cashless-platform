// Effacement à 30 jours du contenu des notifications refusées (mission AL, lot WP14 ; ADR-435) :
// le processus `maintenance` appelle `purge_rejected_webhook_bodies` une fois par heure, en boucle
// tant qu'un lot est plein. L'échéance est en base ; seul un nombre sort d'ici. L'intervalle n'est
// pas réglable : aucun réglage ne prolonge la conservation.
import { Injectable, Logger, Module, type OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { TenantTx } from '../db/tenant-tx';
import { WorkerRegistry, type ProcessWorker } from '../processes/worker';
import { errorReason, logPspAlert } from './psp-alert-log';

export const REJECTED_BODY_PURGE_BATCH = 500;
export const REJECTED_BODY_PURGE_INTERVAL_SECONDS = 3600;
/** Code d'alerte d'un effacement en échec (comme les autres purges). */
const ALARM_PURGE_FAILED = 4;

@Injectable()
export class RejectedBodyPurgeWorker implements ProcessWorker, OnModuleInit {
  readonly name = 'rejected-body-purge';
  private readonly log = new Logger(RejectedBodyPurgeWorker.name);
  private nextRunAt = 0;
  private alarmCode = 0;

  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly tx: TenantTx,
  ) {}

  /** Le registre est celui du processus `maintenance` (processes/maintenance.module.ts). */
  onModuleInit(): void {
    this.moduleRef.get(WorkerRegistry, { strict: false }).register(this);
  }

  /** Un passage si l'intervalle est écoulé ; rend le nombre de contenus effacés. */
  async runOnce(now: number = Date.now()): Promise<number> {
    if (now < this.nextRunAt) return 0;
    this.nextRunAt = now + REJECTED_BODY_PURGE_INTERVAL_SECONDS * 1000;
    let total = 0;
    try {
      for (;;) {
        const n = await this.tx.withoutTenant(async (client) => {
          const { rows } = await client.query<{ n: number }>(
            'SELECT purge_rejected_webhook_bodies($1) AS n',
            [REJECTED_BODY_PURGE_BATCH],
          );
          return Number(rows[0]!.n);
        });
        total += n;
        if (n < REJECTED_BODY_PURGE_BATCH) break;
      }
      this.alarmCode = 0;
    } catch (error) {
      // Nouvel essai au passage suivant ; les autres travailleurs continuent.
      this.nextRunAt = 0;
      this.alarmCode = ALARM_PURGE_FAILED;
      logPspAlert(this.log, {
        event: 'psp.webhook.body_purge_failed',
        severity: 'ERROR',
        reason: errorReason(error),
      });
    }
    return total;
  }

  alarm(): number {
    return this.alarmCode;
  }

  describe(): Promise<string[]> {
    return Promise.resolve([
      `${this.name} : contenus des notifications refusées de plus de 30 jours effacés, toutes ` +
        `les ${REJECTED_BODY_PURGE_INTERVAL_SECONDS} s`,
    ]);
  }
}

@Module({ providers: [RejectedBodyPurgeWorker] })
export class RejectedBodyPurgeModule {}
