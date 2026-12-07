// Grand livre partiel de l'application cliente d'un prestataire (mission 14f, WP03 ; DM « grand livre réduit à
// l'existant »). Lecture seule. Aucune donnée personnelle hors le numéro masqué : ni nom, ni e-mail, ni `customer_id`.
import { Inject, Injectable } from '@nestjs/common';
import type { components } from '@cashless/contracts';
import { APP_CONFIG, type AppConfig } from '../config/config';
import { CascadeService } from '../configuration/cascade.service';
import { effectiveAppMode } from '../configuration/customer-app-mode';
import { CUSTOMER_APP_MODES, type CustomerAppMode } from '../configuration/settings-catalog';
import type { TxClient } from '../db/tenant-tx';
import { BY_EVENT, BY_METHOD, REFUND_ITEMS, REFUND_TOTALS } from './operator-console.sql';
import { maskPhone } from './phone-mask';
import { safeAmount } from './safe-amount';

export type OperatorAppLedger = components['schemas']['OperatorAppLedger'];

interface MethodRow {
  method: OperatorAppLedger['by_method'][number]['method'];
  currency: string;
  succeeded_amount: string;
  count: number;
}
interface EventRow {
  event_id: string;
  name: string;
  status: OperatorAppLedger['by_event'][number]['status'];
  currency: string;
  succeeded_amount: string;
  pending_amount: string;
}
interface TotalRow {
  currency: string;
  amount: string;
  count: number;
}
interface ItemRow {
  anomaly_id: string;
  topup_id: string;
  event_id: string;
  method: OperatorAppLedger['by_method'][number]['method'];
  currency: string;
  amount: string;
  confirmed_at: Date;
  phone: string | null;
  failure_reason: string | null;
}

@Injectable()
export class OperatorAppLedgerService {
  constructor(
    private readonly cascade: CascadeService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async read(client: TxClient, operatorId: string): Promise<OperatorAppLedger> {
    const mode = await this.mode(client, operatorId);
    const methods = (await client.query<MethodRow>(BY_METHOD, [operatorId])).rows;
    const events = (await client.query<EventRow>(BY_EVENT, [operatorId])).rows;
    const totals = (await client.query<TotalRow>(REFUND_TOTALS, [operatorId])).rows;
    const items = (await client.query<ItemRow>(REFUND_ITEMS, [operatorId])).rows;
    return {
      generated_at: new Date().toISOString(),
      customer_app_mode: mode,
      by_method: methods.map((r) => ({
        method: r.method,
        currency: r.currency,
        succeeded_amount: safeAmount(r.succeeded_amount),
        count: r.count,
      })),
      by_event: events.map((r) => ({
        event_id: r.event_id,
        name: r.name,
        status: r.status,
        currency: r.currency,
        succeeded_amount: safeAmount(r.succeeded_amount),
        pending_amount: safeAmount(r.pending_amount),
      })),
      to_refund: {
        total: totals.map((r) => ({ currency: r.currency, amount: safeAmount(r.amount) })),
        count: totals.reduce((n, r) => n + r.count, 0),
        items: items.map((r) => ({
          anomaly_id: r.anomaly_id,
          topup_id: r.topup_id,
          event_id: r.event_id,
          method: r.method,
          currency: r.currency,
          amount: safeAmount(r.amount),
          confirmed_at: r.confirmed_at.toISOString(),
          phone_masked: maskPhone(r.phone),
          failure_reason: r.failure_reason,
        })),
      },
    };
  }

  /**
   * Mode CHOISI au niveau du prestataire (défaut `NONE`), forcé à `NONE` en production. Le plafond du pays ne joue
   * qu'événement par événement (mission H) : ici tous les modes sont permis.
   */
  private async mode(client: TxClient, operatorId: string): Promise<CustomerAppMode> {
    const view = await this.cascade.resolve(client, { operatorId });
    const raw = view.customer_app_mode?.value;
    const chosen = (CUSTOMER_APP_MODES as readonly unknown[]).includes(raw)
      ? (raw as CustomerAppMode)
      : 'NONE';
    return effectiveAppMode(chosen, CUSTOMER_APP_MODES, this.config.production);
  }
}
