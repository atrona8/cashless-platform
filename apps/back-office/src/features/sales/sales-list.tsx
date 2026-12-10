'use client';
import { useBackToEvent } from '@/components/back-to-event';
import { useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { Combobox } from '@/components/ui/combobox';
import { DateField } from '@/components/ui/date-field';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Loading } from '@/features/events/loading';
import { Uv } from '@/components/uv';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { csvSeparatorFor, downloadCsv, tableRows, toCsv, type CsvColumn } from '@/lib/csv';
import { XLSX_TYPE, downloadBytes, toXlsx } from '@/lib/xlsx';
import { formatDateTime } from '@/lib/format';
import { localToUtcIso } from '@/features/events/zoned';
import { useEvent } from '@/features/events/use-event';
import { salesMessages } from './messages';
import { ShortId } from './short-id';
import { ObjectLabel } from '@/components/object-label';
import { useSaleFilterData } from './use-sale-filters';

type SaleRow = Ok<'listEventSales'>['data'][number];
type SaleStatus = SaleRow['status'];

export function SalesList({ eventId }: { eventId?: string }) {
  return (
    <RequireOperation op="listEventSales">
      {eventId ? <SalesTable eventId={eventId} /> : <NoEvent />}
    </RequireOperation>
  );
}

function NoEvent() {
  const t = useT(salesMessages);
  const locale = useLocale();
  return (
    <>
      <PageHeader title={t('list.title')} />
      <Banner tone="info" className="flex flex-wrap items-center gap-3">
        <span>{t('list.noEvent')}</span>
        <Link className="font-medium underline" href={`/${locale}/events`}>
          {t('list.toEvents')}
        </Link>
      </Banner>
    </>
  );
}

/** « nom · 8 car. » quand le nom est connu, sinon l'identifiant abrégé. */
function NamedId({ id, name }: { id: string | null | undefined; name?: string }) {
  if (!id || !name) return <ShortId id={id} />;
  return <span title={id}>{`${name} · ${id.slice(0, 8)}`}</span>;
}

function slug(text: string): string {
  const s = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || 'evenement';
}

function stamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

function SalesTable({ eventId }: { eventId: string }) {
  const back = useBackToEvent(eventId);
  const t = useT(salesMessages);
  const locale = useLocale();
  const event = useEvent(eventId);
  const timeZone = event.data?.timezone;
  const [status, setStatus] = useState<SaleStatus | ''>('');
  const [fromDraft, setFromDraft] = useState('');
  const [toDraft, setToDraft] = useState('');
  const [posId, setPosId] = useState('');
  const [vendorId, setVendorId] = useState('');
  const filters = useSaleFilterData(eventId);
  const tc = useCommonT();
  const [period, setPeriod] = useState<{ from?: string; to?: string }>({});

  const list = useCursorList<SaleRow>(
    'listEventSales',
    {
      event_id: eventId,
      status: status || undefined,
      pos_id: posId || undefined,
      vendor_id: vendorId || undefined,
      from: period.from,
      to: period.to,
    },
    { limit: 50 },
  );
  const firstLoad = list.loading && list.items.length === 0;

  // Colonnes de l'export : liste fermée, identique aux colonnes affichées (NFR-003 : rien de plus).
  const csvColumns: CsvColumn<SaleRow>[] = [
    { header: t('col.date'), value: (s) => formatDateTime(s.occurred_at, timeZone, locale) },
    { header: t('col.amount'), value: (s) => Number(s.amount) },
    {
      header: t('col.pos'),
      value: (s) => (s.pos_id ? (filters.posNames.get(s.pos_id) ?? s.pos_id) : null),
    },
    { header: t('col.merchant'), value: (s) => s.merchant_id },
    {
      header: t('col.vendor'),
      value: (s) => (s.vendor_id ? (filters.vendorNames.get(s.vendor_id) ?? s.vendor_id) : null),
    },
    { header: t('col.device'), value: (s) => s.device_id },
    { header: t('col.channel'), value: (s) => t(`channel.${s.channel}`) },
    { header: t('col.status'), value: (s) => t(`status.${s.status}`) },
  ];
  const exportCsv = (): void => {
    const name = `ventes-${slug(event.data?.name ?? '')}-${stamp(new Date())}.csv`;
    downloadCsv(name, toCsv(list.items, csvColumns, { separator: csvSeparatorFor(locale) }));
  };
  const exportXlsx = (): void => {
    const name = `ventes-${slug(event.data?.name ?? '')}-${stamp(new Date())}.xlsx`;
    downloadBytes(name, toXlsx(tableRows(list.items, csvColumns), t('list.title')), XLSX_TYPE);
  };

  return (
    <>
      <PageHeader
        title={t('list.title')}
        back={back}
        subtitle={event.data ? event.data.name : undefined}
        actions={
          <div className="flex flex-col items-end gap-1">
            <Button
              type="button"
              variant="secondary"
              disabled={list.loading || list.items.length === 0}
              onClick={exportCsv}
            >
              {tc('csv.export')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={list.loading || list.items.length === 0}
              onClick={exportXlsx}
            >
              {tc('xlsx.export')}
            </Button>
            {list.hasMore && list.items.length > 0 ? (
              <p className="text-xs text-ink3">{tc('csv.capped', { count: list.items.length })}</p>
            ) : null}
          </div>
        }
      />
      <form
        className="mb-4 flex flex-wrap items-end gap-3 rounded-r2 border border-line bg-surface p-3"
        onSubmit={(e) => {
          e.preventDefault();
          setPeriod({
            from: localToUtcIso(fromDraft, timeZone),
            to: localToUtcIso(toDraft, timeZone),
          });
        }}
      >
        <div className="w-52">
          <Combobox
            id="sales-status"
            label={t('filter.status')}
            options={[
              { value: '', label: t('filter.all') },
              { value: 'VALID', label: t('status.VALID') },
              { value: 'REVERSED', label: t('status.REVERSED') },
            ]}
            value={status}
            onChange={(v) => setStatus((v ?? '') as SaleStatus | '')}
            emptyText={t('combo.empty')}
          />
        </div>
        {filters.posEnabled ? (
          <div className="w-64">
            <Combobox
              id="sales-pos"
              label={t('filter.pos')}
              options={[
                { value: '', label: t('filter.allPos') },
                ...filters.posOptions.map((o) => ({ value: o.id, label: o.name })),
              ]}
              value={posId}
              onChange={(v) => setPosId(v ?? '')}
              emptyText={t('combo.empty')}
            />
            {filters.posPartial ? (
              <p className="mt-1 text-xs text-ink3">{t('filter.posPartial')}</p>
            ) : null}
          </div>
        ) : null}
        {filters.vendorEnabled ? (
          <div className="w-64">
            <Combobox
              id="sales-vendor"
              label={t('filter.vendor')}
              options={[
                { value: '', label: t('filter.allVendors') },
                ...filters.vendorOptions.map((o) => ({ value: o.id, label: o.name })),
              ]}
              value={vendorId}
              onChange={(v) => setVendorId(v ?? '')}
              emptyText={t('combo.empty')}
            />
            {filters.vendorPartial ? (
              <p className="mt-1 text-xs text-ink3">{t('filter.vendorPartial')}</p>
            ) : null}
          </div>
        ) : null}
        <DateField
          id="sales-from"
          kind="datetime"
          label={t('filter.from')}
          value={fromDraft || null}
          onChange={(v) => setFromDraft(v ?? '')}
        />
        <DateField
          id="sales-to"
          kind="datetime"
          label={t('filter.to')}
          value={toDraft || null}
          onChange={(v) => setToDraft(v ?? '')}
        />
        <Button type="submit" variant="secondary">
          {t('filter.apply')}
        </Button>
        {period.from || period.to || posId || vendorId ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setFromDraft('');
              setToDraft('');
              setPeriod({});
              setPosId('');
              setVendorId('');
            }}
          >
            {t('filter.reset')}
          </Button>
        ) : null}
      </form>
      {!timeZone && !event.isPending ? (
        <p className="mb-3 text-xs text-ink3">{t('list.browserZone')}</p>
      ) : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {firstLoad ? <Loading /> : null}
      {!list.error && !firstLoad ? (
        <DataTable<SaleRow>
          emptyText={t('list.empty')}
          rows={list.items}
          rowKey={(s) => s.transaction_id}
          columns={[
            {
              key: 'date',
              header: t('col.date'),
              cell: (s) => (
                <Link
                  className="font-semibold text-ink hover:underline"
                  href={`/${locale}/sales/${s.transaction_id}`}
                >
                  <DateTime iso={s.occurred_at} timeZone={timeZone} />
                </Link>
              ),
            },
            {
              key: 'amount',
              header: t('col.amount'),
              cell: (s) => (
                <span className="block text-right font-semibold">
                  <Uv minor={s.amount} />
                </span>
              ),
            },
            {
              key: 'pos',
              header: t('col.pos'),
              cell: (s) => (
                <NamedId
                  id={s.pos_id}
                  name={s.pos_id ? filters.posNames.get(s.pos_id) : undefined}
                />
              ),
            },
            {
              key: 'merchant',
              header: t('col.merchant'),
              cell: (s) =>
                s.merchant_id ? (
                  <ObjectLabel type="merchant" id={s.merchant_id} />
                ) : (
                  <ShortId id={s.merchant_id} />
                ),
            },
            {
              key: 'vendor',
              header: t('col.vendor'),
              cell: (s) => (
                <NamedId
                  id={s.vendor_id}
                  name={s.vendor_id ? filters.vendorNames.get(s.vendor_id) : undefined}
                />
              ),
            },
            {
              key: 'device',
              header: t('col.device'),
              cell: (s) =>
                s.device_id ? (
                  <ObjectLabel type="device" id={s.device_id} />
                ) : (
                  <ShortId id={s.device_id} />
                ),
            },
            { key: 'channel', header: t('col.channel'), cell: (s) => t(`channel.${s.channel}`) },
            {
              key: 'status',
              header: t('col.status'),
              cell: (s) => (
                <Badge tone={s.status === 'REVERSED' ? 'danger' : 'ok'}>
                  {t(`status.${s.status}`)}
                </Badge>
              ),
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {!list.hasMore && !list.error && !firstLoad && list.items.length > 0 ? (
        <p className="mt-4 text-center text-sm text-ink3">{t('list.end')}</p>
      ) : null}
    </>
  );
}
