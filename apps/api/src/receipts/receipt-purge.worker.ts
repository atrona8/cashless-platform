// Effacement des photos de reçus (mission RS, WP07 ; NFR-004, ADR-352, ADR-417) : le processus
// `maintenance` réserve les clés à supprimer (`claim_receipt_deletions` : photos échues, envois sans
// rattachement depuis 24 heures), supprime chaque objet hors de toute transaction, puis le confirme
// (`confirm_receipt_deletion`). Au plus un passage par `RECEIPT_PURGE_INTERVAL_SECONDS` (60 à
// 86 400, 86 400 par défaut ; valeur invalide : démarrage refusé). Un passage est borné : chaque clé
// est tentée une fois au plus, il dure 5 minutes au plus (bien moins que les 15 minutes d'une
// réservation) et s'arrête après 5 échecs de suite (panne du stockage) ; les autres travailleurs du
// processus reprennent la main. Une clé en échec isolé n'arrête pas les autres. Après un passage
// incomplet, le suivant vient une fois les réservations expirées (16 minutes), sans attendre
// l'intervalle. L'échéance est posée par la base ; une photo sans échéance n'est jamais effacée
// (OP-N325, ADR-416). Ce travailleur n'a ni clé de chiffrement ni droit de lire un objet : rôle
// `cashless_maint`, port d'effacement seul.
import { Inject, Injectable, Logger, Module, type OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { TenantTx } from '../db/tenant-tx';
import { WorkerRegistry, type ProcessWorker } from '../processes/worker';
import { PHOTO_ERASER } from '../security/port-tokens';
import { PhotoStoreError, type PhotoEraser } from './photo-store';
import { PhotoEraserModule } from './photo-store.module';

const INTERVAL = { min: 60, max: 86_400, fallback: 86_400 };
const BATCH = 100;
/** Durée maximale d'un passage, nettement sous la réservation de 15 minutes de la base. */
const PASS_BUDGET_MS = 300_000;
/** Échecs de suite qui font tenir le stockage pour en panne. */
const MAX_CONSECUTIVE_FAILURES = 5;
/** Attente après la FIN d'un passage incomplet : plus que la réservation de 15 minutes. */
const RETRY_MS = 960_000;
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
    try {
      const pass = await this.pass();
      this.alarmCode = pass.failed > 0 ? ALARM_PURGE_FAILED : 0;
      if (pass.failed > 0 || !pass.complete)
        this.nextRunAt = now + Math.min(this.intervalSeconds * 1000, pass.elapsedMs + RETRY_MS);
      return pass.erased;
    } catch (error) {
      // La réservation a échoué : nouvel essai au passage suivant.
      this.nextRunAt = 0;
      this.alarmCode = ALARM_PURGE_FAILED;
      this.log.error(`receipt-purge : échec (${reason(error)})`);
      throw error;
    }
  }

  /** Un passage borné : voir l'en-tête du fichier. */
  private async pass() {
    const started = Date.now();
    const tried = new Set<string>();
    let erased = 0;
    let failed = 0;
    let streak = 0;
    let complete = true;
    batches: for (;;) {
      const keys = await this.claim();
      const fresh = keys.filter((key) => !tried.has(key));
      for (const key of fresh) {
        if (streak >= MAX_CONSECUTIVE_FAILURES || Date.now() - started >= PASS_BUDGET_MS) {
          complete = false;
          this.log.warn('receipt-purge : passage interrompu, reprise au passage suivant');
          break batches;
        }
        tried.add(key);
        try {
          await this.photos.delete(key);
          await this.tx.withoutTenant((client) =>
            client.query('SELECT confirm_receipt_deletion($1)', [key]),
          );
          erased += 1;
          streak = 0;
        } catch (error) {
          failed += 1;
          streak += 1;
          this.log.error(`receipt-purge : un objet non effacé (${reason(error)})`);
        }
      }
      if (keys.length < BATCH || fresh.length === 0) break;
    }
    return { erased, failed, complete, elapsedMs: Date.now() - started };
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
