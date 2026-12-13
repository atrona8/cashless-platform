// Purge des profils échus (mission K, WP09 ; FR-013, interfaces.md §3.5) : le processus
// `maintenance` appelle `purge_expired_profiles(500)` au plus une fois par
// `PROFILE_PURGE_INTERVAL_SECONDS` (60 à 86 400, 3 600 par défaut ; valeur invalide : démarrage
// refusé), en boucle tant qu'un lot est plein. Toute la logique (échéance, dernière activité,
// photo, défis du numéro) est en base ; la fonction s'exécute sous son propriétaire, qui ignore la
// RLS (comme les `ops_*`, post-roles § 12c) : c'est voulu. Seul le nombre de profils traités sort
// d'ici.
import { Injectable, Logger, Module, type OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { TenantTx } from '../../db/tenant-tx';
import { WorkerRegistry, type ProcessWorker } from '../../processes/worker';

export const PROFILE_PURGE_BATCH = 500;
const INTERVAL = { min: 60, max: 86_400, fallback: 3600 };

/** `PROFILE_PURGE_INTERVAL_SECONDS` : entier de 60 à 86 400, 3 600 par défaut. */
export function profilePurgeIntervalSeconds(raw: string | undefined): number {
  if (raw === undefined || raw === '') return INTERVAL.fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < INTERVAL.min || parsed > INTERVAL.max)
    throw new Error(
      `PROFILE_PURGE_INTERVAL_SECONDS : entier de ${INTERVAL.min} à ${INTERVAL.max} attendu ` +
        `(reçu « ${raw} »)`,
    );
  return parsed;
}

@Injectable()
export class ProfilePurgeWorker implements ProcessWorker, OnModuleInit {
  readonly name = 'profile-purge';
  readonly intervalSeconds = profilePurgeIntervalSeconds(
    process.env.PROFILE_PURGE_INTERVAL_SECONDS,
  );
  private readonly log = new Logger(ProfilePurgeWorker.name);
  private nextRunAt = 0;

  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly tx: TenantTx,
  ) {}

  /** Le registre est celui du processus `maintenance` (processes/maintenance.module.ts). */
  onModuleInit(): void {
    this.moduleRef.get(WorkerRegistry, { strict: false }).register(this);
  }

  /**
   * Un passage si l'intervalle est écoulé ; rend le nombre de profils anonymisés (lots répétés).
   */
  async runOnce(now: number = Date.now()): Promise<number> {
    if (now < this.nextRunAt) return 0;
    this.nextRunAt = now + this.intervalSeconds * 1000;
    let total = 0;
    try {
      for (;;) {
        const n = await this.tx.withoutTenant(async (client) => {
          const { rows } = await client.query<{ n: number }>(
            'SELECT purge_expired_profiles($1) AS n',
            [PROFILE_PURGE_BATCH],
          );
          return Number(rows[0]!.n);
        });
        total += n;
        if (n < PROFILE_PURGE_BATCH) break;
      }
    } catch (error) {
      // Une nouvelle tentative a lieu au prochain intervalle ; aucune donnée du profil n'est
      // journalisée.
      this.nextRunAt = 0;
      this.log.error(`profile-purge : échec (${error instanceof Error ? error.name : 'erreur'})`);
      throw error;
    }
    return total;
  }

  describe(): Promise<string[]> {
    return Promise.resolve([
      `${this.name} : profils échus anonymisés (purge_expired_profiles), toutes les ` +
        `${this.intervalSeconds} s`,
    ]);
  }
}

@Module({ providers: [ProfilePurgeWorker] })
export class ProfilePurgeModule {}
