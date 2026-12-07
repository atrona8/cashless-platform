'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ObjectLabel } from '@/components/object-label';
import { EmptyState } from '@/components/empty-state';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Label } from '@/components/ui/label';
import { Loading } from './loading';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { useIsOrganizer } from './event-overview';
import { eventsMessages } from './messages';
import { EVENT_STATUSES, eventStatusTone, type EventStatus } from './status';

type EventRow = Ok<'getEvent'>;

export function EventsList() {
  return (
    <RequireOperation op="listEvents">
      <EventsListBody />
    </RequireOperation>
  );
}

function EventsListBody() {
  const t = useT(eventsMessages);
  const { operatorId } = useStaff();
  if (operatorId === '') {
    return (
      <>
        <PageHeader title={t('list.title')} />
        <EmptyState text={t('list.noOperator')} />
      </>
    );
  }
  return <EventsTable operatorId={operatorId} />;
}

function EventsTable({ operatorId }: { operatorId: string }) {
  const t = useT(eventsMessages);
  const locale = useLocale();
  const { can } = useStaff();
  const isOrganizer = useIsOrganizer();
  const [status, setStatus] = useState<EventStatus | ''>('');
  const list = useCursorList<EventRow>('listEvents', {
    operator_id: operatorId,
    status: status || undefined,
  });

  return (
    <>
      <PageHeader
        title={t('list.title')}
        actions={
          can('createEvent') && isOrganizer ? (
            <Link
              href={`/${locale}/events/new`}
              className="inline-flex h-9 items-center rounded-r border border-ink bg-ink px-4 text-sm font-medium text-surface hover:bg-ink2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {t('list.new')}
            </Link>
          ) : undefined
        }
      />
      <div className="mb-4 flex items-end gap-3">
        <div>
          <Label htmlFor="events-status">{t('filter.status')}</Label>
          <select
            id="events-status"
            className="mt-1 h-9 rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            value={status}
            onChange={(e) => setStatus(e.target.value as EventStatus | '')}
          >
            <option value="">{t('filter.all')}</option>
            {EVENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? <Loading /> : null}
      {!list.error && !(list.loading && list.items.length === 0) ? (
        <DataTable<EventRow>
          emptyText={t('list.empty')}
          rows={list.items}
          rowKey={(e) => e.event_id}
          columns={[
            {
              key: 'name',
              header: t('col.name'),
              cell: (e) => (
                <Link
                  className="font-semibold text-ink hover:underline"
                  href={`/${locale}/events/${e.event_id}`}
                >
                  {e.name}
                </Link>
              ),
            },
            {
              key: 'status',
              header: t('col.status'),
              cell: (e) => (
                <Badge tone={eventStatusTone(e.status)}>
                  {(EVENT_STATUSES as string[]).includes(e.status)
                    ? t(`status.${e.status}`)
                    : e.status}
                </Badge>
              ),
            },
            {
              key: 'starts',
              header: t('col.starts'),
              cell: (e) =>
                e.starts_at ? <DateTime iso={e.starts_at} timeZone={e.timezone} /> : '—',
            },
            {
              key: 'ends',
              header: t('col.ends'),
              cell: (e) => (e.ends_at ? <DateTime iso={e.ends_at} timeZone={e.timezone} /> : '—'),
            },
            {
              key: 'org',
              header: t('col.organizer'),
              cell: (e) => <ObjectLabel type="organizer" id={e.organizer_id} />,
            },
            { key: 'tz', header: t('col.timezone'), cell: (e) => e.timezone },
            { key: 'cur', header: t('col.currency'), cell: (e) => e.currency },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
    </>
  );
}
