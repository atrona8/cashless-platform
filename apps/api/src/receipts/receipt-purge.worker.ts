// Effacement des photos de reçus (mission RS, WP07 ; NFR-004, ADR-352, ADR-417) : le processus
// `maintenance` réserve les clés à supprimer (`claim_receipt_deletions` : photos échues, envois sans
// rattachement depuis 24 heures), supprime chaque objet hors de toute transaction, puis le confirme
// (`confirm_receipt_deletion`). Au plus un passage par `RECEIPT_PURGE_INTERVAL_SECONDS` (60 à
// 86 400, 86 400 par défaut ; valeur invalide : démarrage refusé). Une clé en échec n'arrête pas les
// autres : sa réservation expire après 15 minutes et elle est reprise. L'échéance est posée par la
// base ; une photo sans échéance n'est jamais effacée (OP-N325, ADR-416). Ce travailleur n'a ni clé
// de chiffrement ni droit de lire un objet : rôle `cashless_maint`, port d'effacement seul.
import { Inject, Injectable, Logger, Module, type OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { TenantTx } from '../db/tenant-tx';
import { WorkerRegistry, type ProcessWorker } from '../processes/worker';
import { PHOTO_ERASER } from '../security/port-tokens';
import { PhotoStoreError, type PhotoEraser } from './photo-store';
import { PhotoEraserModule } from './photo-store.module';

const INTERVAL = { min: 60, max: 86_400, fallback: 86_400 };
const BATCH = 100;
/** Durée d'une réservation non confirmée : après un échec, nouvel essai à ce terme. */
const RETRY_SECONDS = 900;
/** Code d'alerte d'un effacement en échec (comme la purge des corps PSP). */
const ALARM_PURGE_FAILED = 4;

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
  private alarmCode = 0;

  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly tx: TenantTx,
    @Inject(PHOTO_ERASER) private readonly photos: PhotoEraser,
  ) {}

  /** Le registre est celui du processus `maintenance` (processes/maintenance.module.ts). */
  onModuleInit(): void {
    this.moduleRef.get(WorkerRegistry, { strict: false }).register(this);
  }

  /** Un passage si l'intervalle est écoulé ; rend le nombre d'objets effacés et confirmés. */
  async runOnce(now: number = Date.now()): Promise<number> {
    if (now < this.nextRunAt) return 0;
    this.nextRunAt = now + this.intervalSeconds * 1000;
    let erased = 0;
    let failed = 0;
    try {
      for (;;) {
        const keys = await this.claim();
        for (const key of keys) {
          try {
            await this.photos.delete(key);
            await this.tx.withoutTenant((client) =>
              client.query('SELECT confirm_receipt_deletion($1)', [key]),
            );
            erased += 1;
          } catch (error) {
            failed += 1;
            this.log.error(`receipt-purge : un objet non effacé (${reason(error)})`);
          }
        }
        // Les clés réservées ne sont pas rendues de nouveau avant 15 minutes : la boucle finit.
        if (keys.length < BATCH) break;
      }
    } catch (error) {
      // Nouvel essai au passage suivant, sans attendre l'intervalle (un jour).
      this.nextRunAt = 0;
      this.alarmCode = ALARM_PURGE_FAILED;
      this.log.error(`receipt-purge : échec (${reason(error)})`);
      throw error;
    }
    this.alarmCode = failed > 0 ? ALARM_PURGE_FAILED : 0;
    if (failed > 0) this.nextRunAt = now + Math.min(this.intervalSeconds, RETRY_SECONDS) * 1000;
    return erased;
  }

  alarm(): number {
    return this.alarmCode;
  }

  private claim(): Promise<string[]> {
    return this.tx.withoutTenant(async (client) => {
      const { rows } = await client.query<{ key: string }>(
        'SELECT claim_receipt_deletions($1) AS key',
        [BATCH],
      );
      return rows.map((row) => row.key);
    });
  }

  describe(): Promise<string[]> {
    return Promise.resolve([
      `${this.name} : photos de reçus échues et envois orphelins effacés, toutes les ` +
        `${this.intervalSeconds} s`,
    ]);
  }
}

@Module({ imports: [PhotoEraserModule], providers: [ReceiptPurgeWorker] })
export class ReceiptPurgeModule {}

/** Classe ou code seulement : ni clé d'objet ni message d'origine. */
function reason(error: unknown): string {
  if (error instanceof PhotoStoreError) return error.reason;
  return error instanceof Error ? error.name : 'erreur';
}
