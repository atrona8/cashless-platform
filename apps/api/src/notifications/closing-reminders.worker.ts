// Travailleur `closing-reminders` du processus `maintenance` (mission 14m, WP05 ; COM-08, research R3) : un passage de
// `ops_issue_closing_reminders` à chaque tour du registre (boucle de 5 s du processus). Toute la logique (cadence,
// destinataires, escalade unique, idempotence, `FOR UPDATE SKIP LOCKED`) est en base ; ici, seulement l'appel, sous le
// rôle `cashless_maint` (EXECUTE accordé par post-roles.sql § 22), sans prestataire de session. L'instant n'est passé
// que si l'horloge est fausse (`REMINDER_CLOCK`) ; aucun texte ni donnée de festivalier ne passe ici.
import { Inject, Injectable, Module, type OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { TenantTx } from '../db/tenant-tx';
import { WorkerRegistry, type ProcessWorker } from '../processes/worker';
import { REMINDER_CLOCK, reminderClockProvider, type ReminderClock } from './reminder-clock.port';

@Injectable()
export class ClosingRemindersWorker implements ProcessWorker, OnModuleInit {
  readonly name = 'closing-reminders';

  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly tx: TenantTx,
    @Inject(REMINDER_CLOCK) private readonly clock: ReminderClock,
  ) {}

  /** Le registre est celui du processus `maintenance` (processes/maintenance.module.ts). */
  onModuleInit(): void {
    this.moduleRef.get(WorkerRegistry, { strict: false }).register(this);
  }

  /** Un passage ; rend le nombre de notifications créées (le registre repasse tant qu'il y en a). */
  async runOnce(): Promise<number> {
    const now = this.clock.isFake ? this.clock.now() : null;
    return this.tx.withoutTenant(async (client) => {
      const { rows } = await client.query<{ n: number }>(
        'SELECT ops_issue_closing_reminders($1::timestamptz) AS n',
        [now],
      );
      return Number(rows[0]!.n);
    });
  }

  describe(): Promise<string[]> {
    return Promise.resolve([
      `${this.name} : rappels de clôture et escalades (ops_issue_closing_reminders), à chaque tour du processus`,
    ]);
  }
}

@Module({ providers: [reminderClockProvider, ClosingRemindersWorker], exports: [REMINDER_CLOCK] })
export class ClosingRemindersModule {}
