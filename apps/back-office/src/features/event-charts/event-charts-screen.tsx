'use client';
// Graphes d'un événement (mission 14o, ADR-409). Tous les totaux viennent de l'API ; l'écran ne calcule aucun montant.
// Prestataire et organisateur : quatre parties. Commerçant : ses ventes et ses classements seulement (l'API juge).
import { useState, type ReactNode } from 'react';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Uv } from '@/components/uv';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { DateField } from '@/components/ui/date-field';
import { KeyFigures } from '@/components/ui/key-figures';
import { anomaliesMessages } from '@/features/anomalies/messages';
import { anomalyLabel } from '@/features/events/condition-labels';
import { Loading } from '@/features/events/loading';
import { useEvent } from '@/features/events/use-event';
import { MEDIA_MESSAGES } from '@/features/media/messages';
import type { Ok } from '@/lib/api/types';
import { formatDateTime, formatMoney, formatUv } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { RankBars, TimeBars, type Bar } from './bars';
import { ChartCard, ChartFileSuffix } from './chart-card';
import { EVENT_CHARTS_MESSAGES } from './messages';
import { SalesChart, useBucketText, type Activity } from './sales-chart';
import { outOfScope, useChart, type PeriodParams } from './use-chart';

const TOP = 10;

export function EventChartsScreen({ eventId }: { eventId: string }) {
  return (
    <RequireOperation op="getEventActivityChart">
      <Screen eventId={eventId} />
    </RequireOperation>
  );
}

/** Période dans le nom des fichiers exportés : `aujourd-hui`, `evenement` ou `2026-12-01_2026-12-03`. */
export function fileSuffix(p: PeriodParams): string {
  if (p.period === 'TODAY') return 'aujourd-hui';
  if (p.period === 'DATES' && p.from && p.to) return `${p.from}_${p.to}`;
  return 'evenement';
}

function Screen({ eventId }: { eventId: string }) {
  const t = useT(EVENT_CHARTS_MESSAGES);
  const locale = useLocale();
  const { can } = useStaff();
  const event = useEvent(eventId);
  const [period, setPeriod] = useState<PeriodParams>({ period: 'EVENT' });
  const back = can('getEvent') ? 'events' : 'merchant/events';
  return (
    <>
      <PageHeader
        title={event.data ? `${t('title')} · ${event.data.name}` : t('title')}
        subtitle={t('subtitle')}
        back={{ href: `/${locale}/${back}/${encodeURIComponent(eventId)}`, label: t('back') }}
      />
      <PeriodPicker value={period} onChange={setPeriod} />
      <ChartFileSuffix.Provider value={fileSuffix(period)}>
        <ActivitySection eventId={eventId} period={period} />
        <RankingsSection eventId={eventId} period={period} />
        {can('getEventTopupsChart') ? <TopupsSection eventId={eventId} period={period} /> : null}
        {can('getEventFieldChart') ? <FieldSection eventId={eventId} period={period} /> : null}
      </ChartFileSuffix.Provider>
    </>
  );
}

function PeriodPicker({
  value,
  onChange,
}: {
  value: PeriodParams;
  onChange(p: PeriodParams): void;
}) {
  const t = useT(EVENT_CHARTS_MESSAGES);
  const [choosing, setChoosing] = useState(false);
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const wrongOrder = from !== null && to !== null && to < from;
  const shown = choosing ? 'DATES' : value.period;
  return (
    <form
      className="mb-6 flex flex-wrap items-end gap-3 rounded-r2 border border-line bg-surface p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (from && to && !wrongOrder) onChange({ period: 'DATES', from, to });
      }}
    >
      <div role="group" aria-label={t('period')} className="flex gap-2">
        {(['TODAY', 'EVENT', 'DATES'] as const).map((p) => (
          <Button
            key={p}
            variant={shown === p ? 'default' : 'secondary'}
            aria-pressed={shown === p}
            onClick={() => {
              setChoosing(p === 'DATES');
              if (p !== 'DATES') onChange({ period: p });
            }}
          >
            {t(`period.${p}`)}
          </Button>
        ))}
      </div>
      {shown === 'DATES' ? (
        <>
          <DateField id="charts-from" label={t('from')} value={from} onChange={setFrom} />
          <DateField
            id="charts-to"
            label={t('to')}
            value={to}
            onChange={setTo}
            min={from ?? undefined}
            error={wrongOrder ? t('to.error') : null}
          />
          <Button type="submit" variant="secondary" disabled={!from || !to || wrongOrder}>
            {t('apply')}
          </Button>
        </>
      ) : null}
    </form>
  );
}

function Section({
  title,
  query,
  controls,
  children,
}: {
  title: string;
  query: { error: unknown; refetch(): unknown; isPending: boolean; isPlaceholderData: boolean };
  controls?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section aria-label={title} className="mb-10">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        {controls}
      </div>
      {query.error ? (
        <ErrorBanner error={query.error} onRetry={() => void query.refetch()} />
      ) : query.isPending ? (
        <Loading />
      ) : (
        // Chiffres de la période précédente, gardés pendant le calcul de la nouvelle : grisés, et exports désactivés
        // (un fichier ne doit jamais porter le nom d'une période et les chiffres d'une autre).
        <fieldset
          disabled={query.isPlaceholderData}
          aria-busy={query.isPlaceholderData}
          className={`m-0 min-w-0 border-0 p-0 transition-opacity ${query.isPlaceholderData ? 'opacity-50' : ''}`}
        >
          {children}
        </fieldset>
      )}
    </section>
  );
}

interface PartProps {
  eventId: string;
  period: PeriodParams;
}

function ActivitySection({ eventId, period }: PartProps) {
  const t = useT(EVENT_CHARTS_MESSAGES);
  const locale = useLocale();
  const [granularity, setGranularity] = useState('');
  const [merchantId, setMerchantId] = useState('');
  const q = useChart('getEventActivityChart', eventId, {
    ...period,
    granularity: granularity || undefined,
    merchant_id: merchantId || undefined,
  });
  // Commerçants du filtre : ceux qui ont vendu sur tout l'événement (la période ne doit pas vider le choix).
  const rankings = useChart('getEventRankingsChart', eventId, { period: 'EVENT' });
  const merchants = (rankings.data?.merchants ?? []).flatMap((m) =>
    m.merchant_id ? [{ value: m.merchant_id, label: m.name ?? m.merchant_id.slice(0, 8) }] : [],
  );
  const d = q.data;
  const peak = d?.hours_of_day.reduce((p, h) => (h.sales_amount > p.sales_amount ? h : p));
  const hour = (h: number): string => t('hour', { hour: String(h).padStart(2, '0') });
  return (
    <Section
      title={t('part.activity')}
      query={q}
      controls={
        <div className="flex flex-wrap gap-3">
          {merchants.length > 1 ? (
            <div className="w-64">
              <Combobox
                id="charts-merchant"
                label={t('filter.merchant')}
                options={[{ value: '', label: t('filter.allMerchants') }, ...merchants]}
                value={merchantId}
                onChange={(v) => setMerchantId(v ?? '')}
                emptyText={t('filter.none')}
              />
            </div>
          ) : null}
          <div className="w-44">
            <Combobox
              id="charts-granularity"
              label={t('granularity')}
              options={['', 'HOUR', 'DAY'].map((g) => ({
                value: g,
                label: t(`granularity.${g || 'AUTO'}`),
              }))}
              value={granularity}
              onChange={(v) => setGranularity(v ?? '')}
              emptyText={t('filter.none')}
            />
          </div>
        </div>
      }
    >
      {d ? (
        <>
          <div className="mb-6">
            <KeyFigures
              items={[
                {
                  label: t('figure.sales'),
                  value: <Uv minor={d.sales.amount} />,
                  hint: t('figure.count', { count: d.sales.count }),
                },
                {
                  label: t('figure.average'),
                  value:
                    d.sales.average_amount === null ? '—' : <Uv minor={d.sales.average_amount} />,
                },
                {
                  label: t('figure.peak'),
                  value: peak && peak.sales_amount > 0 ? hour(peak.hour) : '—',
                },
                {
                  label: t('figure.reversed'),
                  value: String(d.sales.reversed_count),
                  hint: formatUv(d.sales.reversed_amount, locale),
                },
                ...(d.topups
                  ? [
                      {
                        label: t('figure.topups'),
                        value: <Money minor={d.topups.amount} currency={d.currency} />,
                        hint: t('figure.count', { count: d.topups.count }),
                      },
                    ]
                  : []),
              ]}
            />
          </div>
          {granularity === 'HOUR' && d.granularity === 'DAY' ? (
            <p className="mb-3 text-sm text-ink2">{t('granularity.reduced')}</p>
          ) : null}
          <SalesChart data={d} />
          {d.topups ? <TopupsOverTime data={d} /> : null}
          <ChartCard
            title={t('hours.title')}
            rows={d.hours_of_day}
            columns={[
              { header: t('col.hour'), value: (h) => hour(h.hour) },
              { header: t('col.sales'), value: (h) => h.sales_count },
              {
                header: t('col.salesUv'),
                value: (h) => h.sales_amount,
                cell: (h) => <Uv minor={h.sales_amount} />,
              },
            ]}
            fileName="ventes-par-heure-de-la-journee"
            empty={d.sales.count === 0}
          >
            <TimeBars
              title={t('hours.summary', { hour: peak ? hour(peak.hour) : '' })}
              format={(n) => new Intl.NumberFormat(locale, { notation: 'compact' }).format(n)}
              bars={d.hours_of_day.map((h) => ({
                key: String(h.hour),
                label: hour(h.hour),
                value: h.sales_amount,
                detail: t('sales.detail', {
                  when: hour(h.hour),
                  count: h.sales_count,
                  amount: formatUv(h.sales_amount, locale),
                }),
              }))}
            />
          </ChartCard>
        </>
      ) : null}
    </Section>
  );
}

function TopupsOverTime({ data }: { data: Activity }) {
  const t = useT(EVENT_CHARTS_MESSAGES);
  const locale = useLocale();
  const text = useBucketText(data);
  const money = (n: number): string => formatMoney(n, data.currency, locale);
  return (
    <ChartCard
      title={t('topups.title')}
      rows={data.buckets}
      columns={[
        { header: t('col.when'), value: text.full },
        { header: t('col.topups'), value: (b) => b.topups_count },
        {
          header: t('col.amount', { currency: data.currency }),
          value: (b) => b.topups_amount,
          cell: (b) => <Money minor={b.topups_amount ?? 0} currency={data.currency} />,
        },
      ]}
      fileName="recharges-dans-le-temps"
      empty={!data.topups || data.topups.count === 0}
    >
      <TimeBars
        title={t('topups.summary', {
          count: data.topups?.count ?? 0,
          amount: money(data.topups?.amount ?? 0),
        })}
        format={(n) => new Intl.NumberFormat(locale, { notation: 'compact' }).format(n)}
        bars={data.buckets.map((b) => ({
          key: b.start,
          label: text.short(b),
          value: b.topups_amount ?? 0,
          detail: t('topups.detail', {
            when: text.full(b),
            count: b.topups_count ?? 0,
            amount: money(b.topups_amount ?? 0),
          }),
        }))}
      />
    </ChartCard>
  );
}

type Rankings = Ok<'getEventRankingsChart'>;

function RankingsSection({ eventId, period }: PartProps) {
  const t = useT(EVENT_CHARTS_MESSAGES);
  const locale = useLocale();
  const q = useChart('getEventRankingsChart', eventId, { ...period });
  const d = q.data;
  const uv = (n: number): string => formatUv(n, locale);
  const unknown = t('unknown');
  const itemName = (i: Rankings['items'][number]): string =>
    // Le catalogue n'a que le français et l'anglais : l'anglais pour toute autre langue que le français.
    locale === 'fr' ? i.label_fr : i.label_en;
  const limited = (shown: number, total: number): string | undefined =>
    total > shown ? t('ranking.limited', { shown, total }) : undefined;
  const bars = <T extends { sales_amount: number }>(
    rows: readonly T[],
    label: (row: T) => string,
  ): Bar[] =>
    rows.slice(0, TOP).map((row, i) => ({
      key: String(i),
      label: label(row),
      value: row.sales_amount,
      detail: `${label(row)} : ${uv(row.sales_amount)}`,
    }));
  const amount = {
    header: t('col.salesUv'),
    value: (r: { sales_amount: number }) => r.sales_amount,
    cell: (r: { sales_amount: number }) => <Uv minor={r.sales_amount} />,
  };
  const count = {
    header: t('col.sales'),
    value: (r: { sales_count: number }) => r.sales_count,
  };
  return (
    <Section title={t('part.rankings')} query={q}>
      {d ? (
        <>
          <ChartCard
            title={t('ranking.merchants')}
            note={limited(d.merchants.length, d.merchants_total)}
            rows={d.merchants}
            columns={[
              { header: t('col.merchant'), value: (m) => m.name ?? unknown },
              count,
              amount,
            ]}
            fileName="classement-commercants"
            empty={d.merchants.length === 0}
          >
            <RankBars
              title={t('ranking.merchants')}
              format={uv}
              bars={bars(d.merchants, (m) => m.name ?? unknown)}
            />
          </ChartCard>
          <ChartCard
            title={t('ranking.pos')}
            note={limited(d.points_of_sale.length, d.points_of_sale_total)}
            rows={d.points_of_sale}
            columns={[
              { header: t('col.pos'), value: (p) => p.name ?? unknown },
              { header: t('col.merchant'), value: (p) => p.merchant_name ?? unknown },
              count,
              amount,
            ]}
            fileName="classement-points-de-vente"
            empty={d.points_of_sale.length === 0}
          >
            <RankBars
              title={t('ranking.pos')}
              format={uv}
              bars={bars(d.points_of_sale, (p) => p.name ?? unknown)}
            />
          </ChartCard>
          <ChartCard
            title={t('ranking.items')}
            note={[
              limited(d.items.length, d.items_total),
              d.sales_without_items.count > 0
                ? t('ranking.noItems', {
                    count: d.sales_without_items.count,
                    amount: uv(d.sales_without_items.amount),
                  })
                : undefined,
            ]
              .filter(Boolean)
              .join(' ')}
            rows={d.items}
            columns={[
              { header: t('col.item'), value: itemName },
              { header: t('col.merchant'), value: (i) => i.merchant_name ?? unknown },
              { header: t('col.quantity'), value: (i) => i.quantity },
              amount,
            ]}
            fileName="classement-articles"
            empty={d.items.length === 0}
          >
            <RankBars title={t('ranking.items')} format={uv} bars={bars(d.items, itemName)} />
          </ChartCard>
        </>
      ) : null}
    </Section>
  );
}

function TopupsSection({ eventId, period }: PartProps) {
  const t = useT(EVENT_CHARTS_MESSAGES);
  const locale = useLocale();
  const q = useChart('getEventTopupsChart', eventId, { ...period });
  if (outOfScope(q.error)) return null;
  const d = q.data;
  const method = (m: string): string => t(`method.${m}`);
  const reason = (r: string): string => {
    const text = t(`reason.${r}`);
    return text === `reason.${r}` ? r : text;
  };
  return (
    <Section title={t('part.topups')} query={q}>
      {d ? (
        <>
          <ChartCard
            title={t('methods.title')}
            rows={d.methods}
            columns={[
              { header: t('col.method'), value: (m) => method(m.method) },
              { header: t('col.topups'), value: (m) => m.count },
              {
                header: t('col.amount', { currency: d.currency }),
                value: (m) => m.amount,
                cell: (m) => <Money minor={m.amount} currency={d.currency} />,
              },
            ]}
            fileName="recharges-par-moyen"
            empty={d.methods.length === 0}
          >
            <RankBars
              title={t('methods.title')}
              format={(n) => formatMoney(n, d.currency, locale)}
              bars={d.methods.map((m) => ({
                key: m.method,
                label: method(m.method),
                value: m.amount,
                detail: `${method(m.method)} : ${formatMoney(m.amount, d.currency, locale)}`,
              }))}
            />
          </ChartCard>
          <ChartCard
            title={t('attempts.title')}
            note={t('attempts.note')}
            rows={d.online_attempts}
            columns={[
              { header: t('col.method'), value: (a) => method(a.method) },
              { header: t('attempts.succeeded'), value: (a) => a.succeeded },
              { header: t('attempts.failed'), value: (a) => a.failed },
              { header: t('attempts.expired'), value: (a) => a.expired },
              { header: t('attempts.cancelled'), value: (a) => a.cancelled },
              { header: t('attempts.pending'), value: (a) => a.pending },
            ]}
            fileName="paiements-en-ligne"
            empty={d.online_attempts.length === 0}
          />
          <CountCard
            title={t('reasons.title')}
            header={t('col.reason')}
            fileName="echecs-de-paiement"
            rows={d.failure_reasons.map((r) => ({ label: reason(r.reason), count: r.count }))}
          />
        </>
      ) : null}
    </Section>
  );
}

/** Graphe d'un simple comptage par libellé. */
function CountCard({
  title,
  header,
  fileName,
  rows,
}: {
  title: string;
  header: string;
  fileName: string;
  rows: { label: string; count: number }[];
}) {
  const t = useT(EVENT_CHARTS_MESSAGES);
  const locale = useLocale();
  return (
    <ChartCard
      title={title}
      rows={rows}
      columns={[
        { header, value: (r) => r.label },
        { header: t('col.count'), value: (r) => r.count },
      ]}
      fileName={fileName}
      empty={rows.length === 0}
    >
      <RankBars
        title={title}
        format={(n) => new Intl.NumberFormat(locale).format(n)}
        bars={rows.map((r) => ({
          key: r.label,
          label: r.label,
          value: r.count,
          detail: `${r.label} : ${r.count}`,
        }))}
      />
    </ChartCard>
  );
}

function FieldSection({ eventId, period }: PartProps) {
  const t = useT(EVENT_CHARTS_MESSAGES);
  const tm = useT(MEDIA_MESSAGES);
  const ta = useT(anomaliesMessages);
  const locale = useLocale();
  const q = useChart('getEventFieldChart', eventId, { ...period });
  if (outOfScope(q.error)) return null;
  const d = q.data;
  const uvRows = d
    ? (['sold', 'offered', 'spent', 'other', 'remaining'] as const).map((k) => ({
        label: t(`uv.${k}`),
        amount: d.uv[k],
      }))
    : [];
  return (
    <Section title={t('part.field')} query={q}>
      {d ? (
        <>
          <p className="mb-3 text-sm text-ink2">
            {t('field.now', { date: formatDateTime(d.generated_at, d.timezone, locale) })}
          </p>
          <ChartCard
            title={t('uv.title')}
            note={t('uv.note')}
            rows={uvRows}
            columns={[
              { header: t('col.nature'), value: (r) => r.label },
              { header: 'UV', value: (r) => r.amount, cell: (r) => <Uv minor={r.amount} /> },
            ]}
            fileName="uv-de-l-evenement"
            empty={uvRows.every((r) => r.amount === 0)}
          >
            <KeyFigures
              items={uvRows.map((r) => ({ label: r.label, value: <Uv minor={r.amount} /> }))}
            />
          </ChartCard>
          <CountCard
            title={t('media.title')}
            header={t('col.state')}
            fileName="bracelets"
            rows={d.media.map((m) => ({ label: tm(`status.${m.status}`), count: m.count }))}
          />
          <CountCard
            title={t('devices.title')}
            header={t('col.state')}
            fileName="terminaux"
            rows={(['online', 'offline', 'inactive'] as const)
              .map((k) => ({ label: t(`devices.${k}`), count: d.devices[k] }))
              .filter((r) => r.count > 0)}
          />
          <ChartCard
            title={t('source.title')}
            rows={d.sales_by_source}
            columns={[
              { header: t('col.mode'), value: (s) => t(`source.${s.source}`) },
              { header: t('col.sales'), value: (s) => s.count },
              {
                header: t('col.salesUv'),
                value: (s) => s.amount,
                cell: (s) => <Uv minor={s.amount} />,
              },
            ]}
            fileName="ventes-par-mode"
            empty={d.sales_by_source.every((s) => s.count === 0)}
          >
            <RankBars
              title={t('source.title')}
              format={(n) => formatUv(n, locale)}
              bars={d.sales_by_source.map((s) => ({
                key: s.source,
                label: t(`source.${s.source}`),
                value: s.amount,
                detail: `${t(`source.${s.source}`)} : ${formatUv(s.amount, locale)}`,
              }))}
            />
          </ChartCard>
          <ChartCard
            title={t('anomalies.title')}
            rows={d.anomalies}
            columns={[
              { header: t('col.type'), value: (a) => anomalyLabel(ta, a.kind) },
              { header: t('anomalies.open'), value: (a) => a.open },
              { header: t('anomalies.resolved'), value: (a) => a.resolved },
            ]}
            fileName="anomalies"
            empty={d.anomalies.length === 0}
          >
            <RankBars
              title={t('anomalies.title')}
              format={(n) => new Intl.NumberFormat(locale).format(n)}
              bars={d.anomalies.slice(0, TOP).map((a) => ({
                key: a.kind,
                label: anomalyLabel(ta, a.kind),
                value: a.open + a.resolved,
                detail: `${anomalyLabel(ta, a.kind)} : ${a.open + a.resolved}`,
              }))}
            />
          </ChartCard>
        </>
      ) : null}
    </Section>
  );
}
