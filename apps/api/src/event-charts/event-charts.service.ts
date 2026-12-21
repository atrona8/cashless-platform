// Graphes d'un événement (mission 14o, ADR-409). Lecture seule dans la transaction cloisonnée du prestataire ; tout
// montant vient d'une somme de la base, aucun n'est calculé en flottant. Droits :
//  - `OPERATOR_ADMIN`, `ORGANIZER_ADMIN` de l'événement : les quatre lectures, toutes les ventes ;
//  - `MERCHANT_ADMIN` : `activity` et `rankings` seulement, bornés à ses commerçants qui participent à l'événement
//    (règle partagée avec la liste des ventes) ; jamais les recharges ni l'état du terrain ;
//  - sans aucun de ces rôles : 403 ; avec un rôle mais hors portée : 404.
import { Inject, Injectable } from '@nestjs/common';
import type { components } from '@cashless/contracts';
import type { Request } from 'express';
import { TenantTx, type TxClient } from '../db/tenant-tx';
import { ProblemException } from '../errors/problem';
import { requestPrincipal, type Role } from '../identity/principal';
import { resolveChain } from '../identity/scope-resolver';
import { safeAmount } from '../operator-console/safe-amount';
import { merchantScopeOf, type MerchantScope } from '../sales/sales-scope';
import { TENANT_CONTEXT, type TenantContextProvider } from '../tenancy/tenant-context';
import {
  MAX_DAYS,
  bucketStarts,
  daysBetween,
  granularityFor,
  parseGranularity,
  parseMerchantId,
  parsePeriod,
  type ActivityQuery,
  type Period,
  type PeriodFilter,
  type PeriodQuery,
} from './event-charts.dto';
import * as sql from './event-charts.sql';

type Schemas = components['schemas'];

const WIDE_ROLES: readonly Role[] = ['OPERATOR_ADMIN', 'ORGANIZER_ADMIN'];
const WITH_MERCHANT: readonly Role[] = [...WIDE_ROLES, 'MERCHANT_ADMIN'];

interface Window {
  head: {
    event_id: string;
    currency: string;
    timezone: string;
    generated_at: string;
    period: Period;
    from: string | null;
    to: string | null;
  };
  /** Événement et bornes, dans l'ordre des paramètres $1 à $3 de toutes les requêtes. */
  bounds: [string, Date | null, Date | null];
}

interface HourRow {
  start: string;
  count: number;
  amount: string;
  reversed_count: number;
  reversed_amount: string;
}

interface Bucket {
  salesCount: number;
  salesAmount: bigint;
  reversedCount: number;
  topupsCount: number;
  topupsAmount: bigint;
}

@Injectable()
export class EventChartsService {
  constructor(
    private readonly tx: TenantTx,
    @Inject(TENANT_CONTEXT) private readonly tenant: TenantContextProvider,
  ) {}

  /** `getEventActivityChart`. */
  activity(req: Request, eventId: string, query: ActivityQuery) {
    const asked = parseGranularity(query.granularity);
    const merchantId = parseMerchantId(query.merchant_id);
    return this.read(req, eventId, query, WITH_MERCHANT, (client, w, scope) =>
      this.activityChart(client, w, narrow(scope, merchantId), asked),
    );
  }

  /** `getEventRankingsChart`. */
  rankings(req: Request, eventId: string, query: PeriodQuery) {
    return this.read(req, eventId, query, WITH_MERCHANT, rankingsChart);
  }

  /** `getEventTopupsChart`. */
  topups(req: Request, eventId: string, query: PeriodQuery) {
    return this.read(req, eventId, query, WIDE_ROLES, topupsChart);
  }

  /** `getEventFieldChart`. */
  field(req: Request, eventId: string, query: PeriodQuery) {
    return this.read(req, eventId, query, WIDE_ROLES, fieldChart);
  }

  /** Rôle, paramètres, portée, puis bornes de la période : communs aux quatre lectures, dans cet ordre. */
  private async read<T>(
    req: Request,
    eventId: string,
    query: PeriodQuery,
    roles: readonly Role[],
    chart: (client: TxClient, window: Window, scope: MerchantScope) => Promise<T>,
  ): Promise<T> {
    const principal = requestPrincipal(req);
    if (!principal.assignments.some((a) => roles.includes(a.role)))
      throw new ProblemException('FORBIDDEN');
    const period = parsePeriod(query);
    const { operatorId } = this.tenant.current(req);
    return this.tx.run(operatorId, async (client) => {
      const chain = await resolveChain(client, { type: 'EVENT', id: eventId });
      const scope = await merchantScopeOf(client, principal, chain, eventId, WIDE_ROLES);
      // Une lecture réservée aux rôles larges ne s'ouvre jamais à un commerçant, même s'il tient un rôle large ailleurs.
      if (scope !== null && !roles.includes('MERCHANT_ADMIN'))
        throw new ProblemException('NOT_FOUND');
      await client.query(sql.CHART_MEMORY);
      return chart(client, await eventWindow(client, eventId, period), scope);
    });
  }

  private async activityChart(
    client: TxClient,
    { head, bounds }: Window,
    scope: MerchantScope,
    asked: 'HOUR' | 'DAY' | null,
  ): Promise<Schemas['EventActivityChart']> {
    const { rows: sales } =
      scope === null
        ? await client.query<HourRow>(sql.ALL_SALES_BY_HOUR, [...bounds, head.timezone])
        : await client.query<HourRow>(sql.SALES_BY_HOUR, [...bounds, scope, head.timezone]);
    // Recharges : argent de l'organisateur, hors de la vue d'un commerçant (et sans rapport avec un filtre par commerçant).
    const topups =
      scope === null
        ? (
            await client.query<Pick<HourRow, 'start' | 'count' | 'amount'>>(sql.TOPUPS_BY_HOUR, [
              ...bounds,
              head.timezone,
            ])
          ).rows
        : null;

    const days = [...sales, ...(topups ?? [])].map((r) => r.start.slice(0, 10)).sort();
    const first = head.from ?? days[0];
    const last = head.to ?? days[days.length - 1];
    const span = first && last ? daysBetween(first, last) : 0;
    const granularity = granularityFor(asked, span);
    const buckets = new Map<string, Bucket>();
    const bucket = (start: string): Bucket => {
      const key = granularity === 'HOUR' ? start : `${start.slice(0, 10)}T00:00`;
      let b = buckets.get(key);
      if (!b) {
        b = { salesCount: 0, salesAmount: 0n, reversedCount: 0, topupsCount: 0, topupsAmount: 0n };
        buckets.set(key, b);
      }
      return b;
    };
    // Une date aberrante (horloge d'un terminal) ne doit pas créer des milliers de pas vides.
    if (first && last && span <= MAX_DAYS) bucketStarts(first, last, granularity).forEach(bucket);

    const total = { count: 0, amount: 0n, reversedCount: 0, reversedAmount: 0n };
    const hours = Array.from({ length: 24 }, () => ({ count: 0, amount: 0n }));
    for (const row of sales) {
      const amount = BigInt(row.amount);
      const b = bucket(row.start);
      b.salesCount += row.count;
      b.salesAmount += amount;
      b.reversedCount += row.reversed_count;
      total.count += row.count;
      total.amount += amount;
      total.reversedCount += row.reversed_count;
      total.reversedAmount += BigInt(row.reversed_amount);
      const hour = hours[Number(row.start.slice(11, 13))]!;
      hour.count += row.count;
      hour.amount += amount;
    }
    const credited = { count: 0, amount: 0n };
    for (const row of topups ?? []) {
      const amount = BigInt(row.amount);
      const b = bucket(row.start);
      b.topupsCount += row.count;
      b.topupsAmount += amount;
      credited.count += row.count;
      credited.amount += amount;
    }
    return {
      ...head,
      granularity,
      sales: {
        count: total.count,
        amount: json(total.amount),
        average_amount: total.count === 0 ? null : json(average(total.amount, total.count)),
        reversed_count: total.reversedCount,
        reversed_amount: json(total.reversedAmount),
      },
      topups: topups === null ? null : { count: credited.count, amount: json(credited.amount) },
      buckets: [...buckets.entries()]
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([start, b]) => ({
          start,
          sales_count: b.salesCount,
          sales_amount: json(b.salesAmount),
          reversed_count: b.reversedCount,
          topups_count: topups === null ? null : b.topupsCount,
          topups_amount: topups === null ? null : json(b.topupsAmount),
        })),
      hours_of_day: hours.map((h, hour) => ({
        hour,
        sales_count: h.count,
        sales_amount: json(h.amount),
      })),
    };
  }
}

/** Filtre demandé, toujours à l'intérieur de la portée de la personne. */
function narrow(scope: MerchantScope, merchantId: string | null): MerchantScope {
  if (merchantId === null) return scope;
  return scope === null || scope.includes(merchantId) ? [merchantId] : [];
}

const json = (amount: bigint): number => safeAmount(amount.toString());

/** Total signé des UV (les autres mouvements sont souvent négatifs). */
const signed = (text: string): number =>
  text.startsWith('-') ? -safeAmount(text.slice(1)) : safeAmount(text);

/** Moyenne arrondie au plus proche, en entiers. */
const average = (amount: bigint, count: number): bigint =>
  (amount * 2n + BigInt(count)) / (2n * BigInt(count));

async function eventWindow(
  client: TxClient,
  eventId: string,
  filter: PeriodFilter,
): Promise<Window> {
  const { rows } = await client.query<{
    timezone: string;
    currency: string;
    from: string | null;
    to: string | null;
    starts: Date | null;
    ends: Date | null;
  }>(sql.EVENT_WINDOW, [eventId, filter.period, filter.from, filter.to]);
  const row = rows[0];
  if (!row) throw new ProblemException('NOT_FOUND');
  return {
    head: {
      event_id: eventId,
      currency: row.currency,
      timezone: row.timezone,
      generated_at: new Date().toISOString(),
      period: filter.period,
      from: row.from,
      to: row.to,
    },
    bounds: [eventId, row.starts, row.ends],
  };
}

type Amounts<T> = Omit<T, 'sales_amount'> & { sales_amount: string };

async function rankingsChart(
  client: TxClient,
  { head, bounds }: Window,
  scope: MerchantScope,
): Promise<Schemas['EventRankingsChart']> {
  type Chart = Schemas['EventRankingsChart'];
  const { rows } = await client.query<{
    merchants_total: number;
    points_of_sale_total: number;
    items_total: number;
    merchants: Amounts<Chart['merchants'][number]>[];
    points_of_sale: Amounts<Chart['points_of_sale'][number]>[];
    items: (Omit<Amounts<Chart['items'][number]>, 'quantity'> & { quantity: string })[];
    no_items_count: number;
    no_items_amount: string;
  }>(sql.RANKINGS, [...bounds, scope]);
  const r = rows[0]!;
  return {
    ...head,
    merchants_total: r.merchants_total,
    merchants: r.merchants.map((m) => ({ ...m, sales_amount: safeAmount(m.sales_amount) })),
    points_of_sale_total: r.points_of_sale_total,
    points_of_sale: r.points_of_sale.map((p) => ({
      ...p,
      sales_amount: safeAmount(p.sales_amount),
    })),
    items_total: r.items_total,
    items: r.items.map((i) => ({
      ...i,
      quantity: safeAmount(i.quantity),
      sales_amount: safeAmount(i.sales_amount),
    })),
    sales_without_items: { count: r.no_items_count, amount: safeAmount(r.no_items_amount) },
  };
}

async function topupsChart(
  client: TxClient,
  { head, bounds }: Window,
): Promise<Schemas['EventTopupsChart']> {
  type Chart = Schemas['EventTopupsChart'];
  type Method = Omit<Chart['methods'][number], 'amount'> & { amount: string };
  const methods = await client.query<Method>(sql.TOPUPS_BY_METHOD, bounds);
  const attempts = await client.query<Chart['online_attempts'][number]>(
    sql.ONLINE_ATTEMPTS,
    bounds,
  );
  const reasons = await client.query<Chart['failure_reasons'][number]>(sql.FAILURE_REASONS, bounds);
  return {
    ...head,
    methods: methods.rows.map((m) => ({ ...m, amount: safeAmount(m.amount) })),
    online_attempts: attempts.rows,
    failure_reasons: reasons.rows,
  };
}

const SOURCES = ['ONLINE', 'OFFLINE_SYNC', 'EDGE_SYNC'] as const;

async function fieldChart(
  client: TxClient,
  { head, bounds }: Window,
): Promise<Schemas['EventFieldChart']> {
  type Chart = Schemas['EventFieldChart'];
  type Uv = Record<keyof Chart['uv'], string>;
  const event = [head.event_id];
  const uv = (await client.query<Uv>(sql.UV_TOTALS, event)).rows[0]!;
  const media = await client.query<Chart['media'][number]>(sql.MEDIA_BY_STATUS, event);
  const devices = await client.query<Chart['devices']>(sql.DEVICES_STATE, event);
  const sources = await client.query<{ source: string; count: number; amount: string }>(
    sql.ALL_SALES_BY_SOURCE,
    bounds,
  );
  const anomalies = await client.query<Chart['anomalies'][number]>(sql.ANOMALIES_BY_KIND, bounds);
  return {
    ...head,
    uv: {
      sold: signed(uv.sold),
      offered: signed(uv.offered),
      spent: signed(uv.spent),
      other: signed(uv.other),
      remaining: signed(uv.remaining),
    },
    media: media.rows,
    devices: devices.rows[0]!,
    sales_by_source: SOURCES.map((source) => {
      const row = sources.rows.find((s) => s.source === source);
      return { source, count: row?.count ?? 0, amount: safeAmount(row?.amount ?? '0') };
    }),
    anomalies: anomalies.rows,
  };
}
