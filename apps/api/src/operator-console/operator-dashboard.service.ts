// Tableau de bord du prestataire (mission 14f, WP03 ; DM « indicateurs approchés »). Calculé à la lecture, rien n'est
// stocké. Montants en unités mineures, par devise ; aucune donnée personnelle.
import { Injectable } from '@nestjs/common';
import type { TxClient } from '../db/tenant-tx';
import type { components } from '@cashless/contracts';
import {
  APP_TOPUPS_TO_REFUND_COUNT,
  CLOSING_LATE,
  DEVICES,
  ENROLLMENT_FAILURES,
  LIVE_EVENTS,
  PAYOUTS,
  PAYOUTS_BLOCKED,
} from './operator-console.sql';
import { safeAmount } from './safe-amount';

export type OperatorDashboard = components['schemas']['OperatorDashboard'];

interface LiveEventRow {
  event_id: string;
  name: string;
  organizer_id: string;
  organizer_name: string;
  ends_at: Date | null;
  currency: string;
  ended: boolean;
  topups_today: string;
  topups_today_app: string;
  open_anomalies: number;
}

@Injectable()
export class OperatorDashboardService {
  async read(client: TxClient, operatorId: string): Promise<OperatorDashboard> {
    const events = (await client.query<LiveEventRow>(LIVE_EVENTS, [operatorId])).rows;
    const devices = (await client.query<{ online: number; offline: number }>(DEVICES, [operatorId]))
      .rows[0]!;
    const payouts = (
      await client.query<{ to_validate: number; to_pay: number }>(PAYOUTS, [operatorId])
    ).rows[0]!;
    const refunds = (await client.query<{ n: number }>(APP_TOPUPS_TO_REFUND_COUNT, [operatorId]))
      .rows[0]!.n;

    // Montants par devise : sommes en bigint (jamais en flottant).
    const byCurrency = new Map<string, { total: bigint; app: bigint }>();
    for (const e of events) {
      const entry = byCurrency.get(e.currency) ?? { total: 0n, app: 0n };
      entry.total += BigInt(e.topups_today);
      entry.app += BigInt(e.topups_today_app);
      byCurrency.set(e.currency, entry);
    }
    const alerts: OperatorDashboard['alerts'] = [];
    if (refunds > 0) alerts.push({ kind: 'APP_TOPUP_TO_REFUND', count: refunds, event_id: null });
    for (const e of events)
      if (e.ended) alerts.push({ kind: 'EVENT_ENDED_STILL_LIVE', count: 1, event_id: e.event_id });
    for (const row of (await client.query<{ event_id: string }>(CLOSING_LATE, [operatorId])).rows)
      alerts.push({ kind: 'CLOSING_LATE', count: 1, event_id: row.event_id });
    const blocked = await client.query<{ event_id: string; n: number }>(PAYOUTS_BLOCKED, [
      operatorId,
    ]);
    for (const row of blocked.rows)
      alerts.push({ kind: 'PAYOUT_BLOCKED', count: row.n, event_id: row.event_id });
    for (const row of (await client.query<{ n: number }>(ENROLLMENT_FAILURES, [operatorId])).rows)
      alerts.push({ kind: 'ENROLLMENT_FAILURES', count: row.n, event_id: null });

    return {
      generated_at: new Date().toISOString(),
      events_live: events.length,
      organizers_live: new Set(events.map((e) => e.organizer_id)).size,
      topups_today: [...byCurrency.entries()]
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([currency, v]) => ({
          currency,
          total: safeAmount(v.total.toString()),
          app: safeAmount(v.app.toString()),
        })),
      devices: { online: devices.online, offline: devices.offline },
      payouts_to_process: { to_validate: payouts.to_validate, to_pay: payouts.to_pay },
      alerts,
      live_events: events.map((e) => ({
        event_id: e.event_id,
        name: e.name,
        organizer_id: e.organizer_id,
        organizer_name: e.organizer_name,
        // `ends_at` est facultative en base ; le contrat l'exige : un événement `LIVE` sans fin est rendu à `now`.
        ends_at: (e.ends_at ?? new Date()).toISOString(),
        currency: e.currency,
        topups_today: safeAmount(e.topups_today),
        topups_today_app: safeAmount(e.topups_today_app),
        open_anomalies: e.open_anomalies,
      })),
    };
  }
}
