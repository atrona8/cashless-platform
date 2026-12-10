// Accès aux livraisons par les deux seules fonctions du rôle `cashless_notifier` (mission 14m, WP07 ; interfaces-lots
// § 4) : `ops_claim_deliveries` et `ops_finish_delivery`. Chaque appel est une requête seule (validée aussitôt) : le
// bail de la base, pas un verrou de ligne, protège la livraison pendant l'envoi. Aucune table n'est lue ici.
import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { NOTIFIER_POOL } from '../db/notifier-db.module';

export type DeliveryChannel = 'EMAIL' | 'SMS' | 'WHATSAPP';

export interface SmtpSettingsJson {
  from_address: string;
  display_name: string;
  smtp_host: string;
  smtp_port: 25 | 465 | 587 | 2525;
  smtp_username: string;
  /** Enveloppe `enc:v1:` : jamais le clair. */
  password_sealed: string;
}

export interface SmsAccountJson {
  provider: string;
  sender_id: string;
  /** Enveloppe `enc:v1:` : jamais le clair. */
  secret_sealed: string;
}

export interface DeliveryJob {
  delivery_id: string;
  channel: DeliveryChannel;
  operator_id: string;
  recipient_email: string | null;
  recipient_phone: string | null;
  event_name: string;
  expected_step: string;
  kind: string;
  reminder_no: number;
  locale: string;
  smtp_settings: SmtpSettingsJson | null;
  sms_account: SmsAccountJson | null;
}

export type FinishStatus = 'SENT' | 'FAILED' | 'SKIPPED';
export type DeliveryFailureCode =
  | 'SMTP_ERROR'
  | 'SMS_ERROR'
  | 'WHATSAPP_ERROR'
  | 'TIMEOUT'
  | 'REJECTED'
  | 'NOT_CONFIGURED'
  | 'NO_RECIPIENT'
  | 'SECRET_UNAVAILABLE'
  | 'UNKNOWN';

@Injectable()
export class DeliveriesRepository {
  constructor(@Inject(NOTIFIER_POOL) private readonly pool: Pick<Pool, 'query'>) {}

  async claim(worker: string, limit: number): Promise<DeliveryJob[]> {
    const { rows } = await this.pool.query<DeliveryJob>(
      'SELECT * FROM ops_claim_deliveries($1::text, $2::int)',
      [worker, limit],
    );
    return rows;
  }

  async finish(
    deliveryId: string,
    status: FinishStatus,
    failureCode: DeliveryFailureCode | null,
  ): Promise<void> {
    await this.pool.query('SELECT ops_finish_delivery($1::uuid, $2::text, $3::text)', [
      deliveryId,
      status,
      failureCode,
    ]);
  }
}
