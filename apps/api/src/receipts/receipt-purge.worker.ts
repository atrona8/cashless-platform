// Effacement des photos de reçus échues (mission RS, WP07 ; NFR-004, ADR-352) : le processus
// `maintenance` appelle `purge_receipt_photos` au plus une fois par
// `RECEIPT_PURGE_INTERVAL_SECONDS` (60 à 86 400, 86 400 par défaut ; valeur invalide : démarrage
// refusé). L'échéance est posée par la base (rapprochement ou perte confirmée + 90 jours) ; une
// photo sans échéance n'est jamais effacée (OP-N325, ADR-416). Ce travailleur ne lit aucune photo
// et n'a ni clé ni coffre : rôle `cashless_maint`, seul le nombre de photos effacées sort d'ici.
import { Injectable, Logger, Module, type OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { TenantTx } from '../db/tenant-tx';
import { WorkerRegistry, type ProcessWorker } from '../processes/worker';

const INTERVAL = { min: 60, max: 86_400, fallback: 86_400 };

/** `RECEIPT_PURGE_INTERVAL_SECONDS` : entier de 60 à 86 400, 86 400 par défaut. */
export function receiptPurgeIntervalSeconds(raw: string | undefined): number {
  if (raw === undefined || raw === '') return INTERVAL.fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < INTERVAL.min || parsed > INTERVAL.max)
    throw new Error(
      `RECEIPT_PURGE_INTERVAL_SECONDS : entier de ${INTERVAL.min} à ${INTERVAL.max} attendu ` +
        `(reçu « ${raw} »)`,
    );
  return parsed;
}

@Injectable()
export class ReceiptPurgeWorker implements ProcessWorker, OnModuleInit {
  readonly name = 'receipt-purge';
  readonly intervalSeconds = receiptPurgeIntervalSeconds(
    process.env.RECEIPT_PURGE_INTERVAL_SECONDS,
  );
  private readonly log = new Logger(ReceiptPurgeWorker.name);
  private nextRunAt = 0;

  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly tx: TenantTx,
  ) {}

  /** Le registre est celui du processus `maintenance` (processes/maintenance.module.ts). */
  onModuleInit(): void {
    this.moduleRef.get(WorkerRegistry, { strict: false }).register(this);
  }

  /** Un passage si l'intervalle est écoulé ; rend le nombre de photos effacées. */
  async runOnce(now: number = Date.now()): Promise<number> {
    if (now < this.nextRunAt) return 0;
    this.nextRunAt = now + this.intervalSeconds * 1000;
    try {
      return await this.tx.withoutTenant(async (client) => {
        const { rows } = await client.query<{ n: number }>(
          'SELECT purge_receipt_photos(clock_timestamp()) AS n',
        );
        return Number(rows[0]!.n);
      });
    } catch (error) {
      // Nouvel essai au passage suivant, sans attendre l'intervalle (un jour).
      this.nextRunAt = 0;
      this.log.error(`receipt-purge : échec (${error instanceof Error ? error.name : 'erreur'})`);
      throw error;
    }
  }

  describe(): Promise<string[]> {
    return Promise.resolve([
      `${this.name} : photos de reçus échues effacées (purge_receipt_photos), toutes les ` +
        `${this.intervalSeconds} s`,
    ]);
  }
}

@Module({ providers: [ReceiptPurgeWorker] })
export class ReceiptPurgeModule {}
