// Travailleur `customer-push-dispatch` du processus `notifier` (mission RE, WP06 ; ADR-476) : alerte
// sur le téléphone, texte général sans montant, événement ni nom. 5 essais au plus ; un jeton dit
// périmé est retiré. Échec définitif : une ligne ALERT sans jeton. Ni TenantTx ni PlatformTx.
// A FAIRE RELIRE PAR UNE PERSONNE (jetons de téléphone).
import { hostname } from 'node:os';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { WorkerRegistry, type ProcessWorker } from '../processes/worker';
import { pushAlert } from './customer-messages';
import { CustomerPushesRepository, type CustomerPushJob } from './customer-pushes.repository';
import { PUSH_SENDER, type PushResult, type PushSender } from './push-sender.port';

export const CUSTOMER_PUSH_CLAIM_LIMIT = 50;

/** Identifiant de la file et code fermé seulement. */
function alertFinalFailure(id: string, code: string): void {
  console.error(JSON.stringify({ level: 'ALERT', event: 'CUSTOMER_PUSH_FAILED', id, code }));
}

@Injectable()
export class CustomerPushDispatchWorker implements ProcessWorker, OnModuleInit {
  readonly name = 'customer-push-dispatch';
  private readonly workerId = `notifier-${hostname()}-${process.pid}`.slice(0, 64);
  private unrecorded = 0;

  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly pushes: CustomerPushesRepository,
    @Inject(PUSH_SENDER) private readonly sender: PushSender,
  ) {}

  onModuleInit(): void {
    this.moduleRef.get(WorkerRegistry, { strict: false }).register(this);
  }

  async runOnce(): Promise<number> {
    this.unrecorded = 0;
    const jobs = await this.pushes.claim(this.workerId, CUSTOMER_PUSH_CLAIM_LIMIT);
    for (const job of jobs) {
      if (job.final_failure) {
        alertFinalFailure(job.delivery_id, 'TIMEOUT');
        continue;
      }
      try {
        await this.dispatch(job);
      } catch {
        // Le bail expirera : l'envoi sera repris. Aucun détail n'est journalisé.
        this.unrecorded += 1;
        console.error(JSON.stringify({ level: 'ALERT', event: 'NOTIFIER_FINISH_FAILED' }));
      }
    }
    return jobs.length;
  }

  alarm(): number {
    return this.unrecorded > 0 ? 2 : 0;
  }

  describe(): Promise<string[]> {
    return Promise.resolve([
      `${this.name} : alertes sur le téléphone des festivaliers (ops_claim_customer_pushes, ops_finish_customer_push)`,
    ]);
  }

  private async dispatch(job: CustomerPushJob): Promise<void> {
    const id = job.delivery_id;
    if (job.token === null || job.platform === null || !this.sender.isConfigured()) {
      await this.pushes.finish(id, 'SKIPPED', 'NOT_CONFIGURED', null);
      return;
    }
    const result = await this.sender
      .send({ token: job.token, platform: job.platform, ...pushAlert(job.locale) })
      .catch((): PushResult => ({ ok: false, code: 'UNKNOWN', stale: false }));
    if (result.ok) await this.pushes.finish(id, 'SENT', null, null);
    else if (result.stale) await this.pushes.finish(id, 'STALE', null, job.token);
    else if ((await this.pushes.finish(id, 'FAILED', result.code, null)) === 'FAILED')
      alertFinalFailure(id, result.code);
  }
}
