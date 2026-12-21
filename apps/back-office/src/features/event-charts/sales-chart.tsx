'use client';
// Ventes dans le temps : partagé par la page des graphes et la fiche de l'événement.
import { Uv } from '@/components/uv';
import type { Ok } from '@/lib/api/types';
import { formatUv } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { TimeBars } from './bars';
import { ChartCard, type ChartColumn } from './chart-card';
import { bucketLabel, bucketTitle } from './format';
import { EVENT_CHARTS_MESSAGES } from './messages';

export type Activity = Ok<'getEventActivityChart'>;
type Bucket = Activity['buckets'][number];

/** Libellés d'un pas (court, complet) dans la langue de l'interface. */
export function useBucketText(data: Activity) {
  const t = useT(EVENT_CHARTS_MESSAGES);
  const locale = useLocale();
  const hour = (h: string): string => t('hour', { hour: h });
  const manyDays = new Set(data.buckets.map((b) => b.start.slice(0, 10))).size > 1;
  return {
    short: (b: Bucket) => bucketLabel(b.start, data.granularity, manyDays, hour),
    full: (b: Bucket) => bucketTitle(b.start, data.granularity, locale, hour),
  };
}

export function SalesChart({ data }: { data: Activity }) {
  const t = useT(EVENT_CHARTS_MESSAGES);
  const locale = useLocale();
  const text = useBucketText(data);
  const uv = (n: number): string => formatUv(n, locale);
  const columns: ChartColumn<Bucket>[] = [
    { header: t('col.when'), value: text.full },
    { header: t('col.sales'), value: (b) => b.sales_count },
    {
      header: t('col.salesUv'),
      value: (b) => b.sales_amount,
      cell: (b) => <Uv minor={b.sales_amount} />,
    },
    { header: t('col.reversed'), value: (b) => b.reversed_count },
  ];
  return (
    <ChartCard
      title={t('sales.title')}
      rows={data.buckets}
      columns={columns}
      fileName="ventes-dans-le-temps"
      empty={data.sales.count === 0 && data.sales.reversed_count === 0}
    >
      <TimeBars
        title={t('sales.summary', { count: data.sales.count, amount: uv(data.sales.amount) })}
        format={(n) => new Intl.NumberFormat(locale, { notation: 'compact' }).format(n)}
        bars={data.buckets.map((b) => ({
          key: b.start,
          label: text.short(b),
          value: b.sales_amount,
          detail: t('sales.detail', {
            when: text.full(b),
            count: b.sales_count,
            amount: uv(b.sales_amount),
          }),
        }))}
      />
    </ChartCard>
  );
}
