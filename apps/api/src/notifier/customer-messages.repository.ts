// File des messages aux festivaliers (mission RE, WP06) : `ops_claim_customer_messages` et
// `ops_finish_customer_message`, seules voies du rôle `cashless_notifier`. Aucune table n'est lue
// ici ; le numéro ne sort que de la prise.
import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { NOTIFIER_POOL } from '../db/notifier-db.module';
import type { DeliveryFailureCode, FinishStatus, SmsAccountJson } from './deliveries.repository';

export interface CustomerMessageJob {
  message_id: string;
  channel: 'WHATSAPP' | 'SMS';
  operator_id: string;
  recipient_phone: string | null;
  event_name: string | null;
  old_amount: bigint | string;
  new_amount: bigint | string | null;
  currency: string;
  minor_units: number | null;
  locale: string;
  sms_account: SmsAccountJson | null;
  /** Rien à envoyer : l'envoi vient d'échouer définitivement (bail expiré au dernier essai). */
  final_failure: boolean;
}

/** État du message après la fin d'une tentative. */
export type MessageState = 'PENDING' | 'SENT' | 'SKIPPED' | 'FAILED' | 'CANCELLED';

@Injectable()
export class CustomerMessagesRepository {
  constructor(@Inject(NOTIFIER_POOL) private readonly pool: Pick<Pool, 'query'>) {}

  async claim(worker: string, limit: number): Promise<CustomerMessageJob[]> {
    const { rows } = await this.pool.query<CustomerMessageJob>(
      'SELECT * FROM ops_claim_customer_messages($1::text, $2::int)',
      [worker, limit],
    );
    return rows;
  }

  async finish(
    messageId: string,
    status: FinishStatus,
    failureCode: DeliveryFailureCode | null,
    channel: CustomerMessageJob['channel'],
  ): Promise<MessageState> {
    const { rows } = await this.pool.query<{ state: MessageState }>(
      'SELECT ops_finish_customer_message($1::uuid, $2::text, $3::text, $4::text) AS state',
      [messageId, status, failureCode, channel],
    );
    return rows[0]!.state;
  }
}
