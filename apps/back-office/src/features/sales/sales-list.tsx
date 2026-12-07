'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Loading } from '@/features/events/loading';
import { Uv } from '@/components/uv';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useLocale, useT } from '@/lib/i18n';
import { localToUtcIso } from '@/features/events/zoned';
import { useEvent } from '@/features/events/use-event';
import { salesMessages } from './messages';
import { ShortId } from './short-id';
import { ObjectLabel } from '@/components/object-label';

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

function SalesTable({ eventId }: { eventId: string }) {
  const t = useT(salesMessages);
  const locale = useLocale();
  const event = useEvent(eventId);
  const timeZone = event.data?.timezone;
  const [status, setStatus] = useState<SaleStatus | ''>('');
  const [fromDraft, setFromDraft] = useState('');
  const [toDraft, setToDraft] = useState('');
  const [period, setPeriod] = useState<{ from?: string; to?: string }>({});

  const list = useCursorList<SaleRow>(
    'listEventSales',
    { event_id: eventId, status: status || undefined, from: period.from, to: period.to },
    { limit: 50 },
  );
  const firstLoad = list.loading && list.items.length === 0;

  return (
    <>
      <PageHeader title={t('list.title')} subtitle={event.data ? event.data.name : undefined} />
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
        <div>
          <Label htmlFor="sales-status">{t('filter.status')}</Label>
          <select
            id="sales-status"
            className="mt-1 h-9 rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            value={status}
            onChange={(e) => setStatus(e.target.value as SaleStatus | '')}
          >
            <option value="">{t('filter.all')}</option>
            <option value="VALID">{t('status.VALID')}</option>
            <option value="REVERSED">{t('status.REVERSED')}</option>
          </select>
        </div>
        <div>
          <Label htmlFor="sales-from">{t('filter.from')}</Label>
          <Input
            id="sales-from"
            type="datetime-local"
            value={fromDraft}
            onChange={(e) => setFromDraft(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="sales-to">{t('filter.to')}</Label>
          <Input
            id="sales-to"
            type="datetime-local"
            value={toDraft}
            onChange={(e) => setToDraft(e.target.value)}
          />
        </div>
        <Button type="submit" variant="secondary">
          {t('filter.apply')}
        </Button>
        {period.from || period.to ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setFromDraft('');
              setToDraft('');
              setPeriod({});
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
            { key: 'pos', header: t('col.pos'), cell: (s) => <ShortId id={s.pos_id} /> },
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
            { key: 'vendor', header: t('col.vendor'), cell: (s) => <ShortId id={s.vendor_id} /> },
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
