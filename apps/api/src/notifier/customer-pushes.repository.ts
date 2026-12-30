// File des alertes (mission RE, WP06) : `ops_claim_customer_pushes` et `ops_finish_customer_push`,
// seules voies du rôle `cashless_notifier`. Le jeton ne sort que de la prise.
import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { NOTIFIER_POOL } from '../db/notifier-db.module';
import type { PushFailureCode } from './push-sender.port';

export interface CustomerPushJob {
  delivery_id: string;
  platform: 'ANDROID' | 'IOS' | null;
  token: string | null;
  locale: string;
  /** Rien à envoyer : l'alerte vient d'échouer définitivement (bail expiré au dernier essai). */
  final_failure: boolean;
}

export type PushFinish = 'SENT' | 'FAILED' | 'SKIPPED' | 'STALE';
export type PushState = 'PENDING' | 'SENT' | 'SKIPPED' | 'FAILED';

@Injectable()
export class CustomerPushesRepository {
  constructor(@Inject(NOTIFIER_POOL) private readonly pool: Pick<Pool, 'query'>) {}

  async claim(worker: string, limit: number): Promise<CustomerPushJob[]> {
    const { rows } = await this.pool.query<CustomerPushJob>(
      'SELECT * FROM ops_claim_customer_pushes($1::text, $2::int)',
      [worker, limit],
    );
    return rows;
  }

  /** `token` : le jeton employé, pour ne retirer que lui (statut `STALE`). */
  async finish(
    deliveryId: string,
    status: PushFinish,
    failureCode: PushFailureCode | 'NOT_CONFIGURED' | null,
    token: string | null,
  ): Promise<PushState> {
    const { rows } = await this.pool.query<{ state: PushState }>(
      'SELECT ops_finish_customer_push($1::uuid, $2::text, $3::text, $4::text) AS state',
      [deliveryId, status, failureCode, token],
    );
    return rows[0]!.state;
  }
}
