'use client';
import { useState } from 'react';
import { useQueries } from '@tanstack/react-query';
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
import { bffGet } from '@/lib/api/bff-client';
import { boundedCount, formatBounded } from '@/lib/api/bounded-count';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { useIsOrganizer } from './event-overview';
import { eventsMessages } from './messages';
import { nextStatus } from './next-step';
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

  const conditions = useNextConditions(list.items);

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
      <StatusKpis operatorId={operatorId} selected={status} onSelect={setStatus} />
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
            ...(can('getEventStatusConditions')
              ? [
                  {
                    key: 'next',
                    header: t('list.col.next'),
                    cell: (e: EventRow) => (
                      <NextStepCell ev={e} state={conditions.get(e.event_id)} />
                    ),
                  },
                ]
              : []),
            { key: 'tz', header: t('col.timezone'), cell: (e) => e.timezone },
            { key: 'cur', header: t('col.currency'), cell: (e) => e.currency },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
    </>
  );
}

type ConditionRows = Ok<'getEventStatusConditions'>;
interface CondState {
  loading: boolean;
  error: boolean;
  rows?: ConditionRows;
}

/** Une lecture par ligne affichée (50 au plus), avec `to` explicite (clé distincte de la vue d'ensemble) ; aucune pour CLOSED. */
function useNextConditions(items: EventRow[]): Map<string, CondState> {
  const { operatorId, can } = useStaff();
  const allowed = can('getEventStatusConditions');
  const targets = items.map((e) => ({ e, to: nextStatus(e.status) }));
  const results = useQueries({
    queries: targets.map(({ e, to }) => ({
      queryKey: ['event-overview', 'conditions', operatorId, { event_id: e.event_id, to }],
      queryFn: () =>
        bffGet<ConditionRows>('getEventStatusConditions', {
          operator_id: operatorId,
          event_id: e.event_id,
          to: to ?? undefined,
        }),
      enabled: allowed && to !== null,
      staleTime: 60_000,
    })),
  });
  const out = new Map<string, CondState>();
  targets.forEach(({ e }, i) => {
    const r = results[i];
    if (!r) return;
    out.set(e.event_id, {
      loading: r.isPending && r.fetchStatus !== 'idle',
      error: r.isError,
      rows: Array.isArray(r.data) ? r.data : undefined,
    });
  });
  return out;
}

function NextStepCell({ ev, state }: { ev: EventRow; state: CondState | undefined }) {
  const t = useT(eventsMessages);
  const next = nextStatus(ev.status);
  if (!next) return <>—</>;
  if (!state || state.loading) return <>…</>;
  if (state.error || !state.rows) return <span title={t('list.next.unavailable')}>—</span>;
  const missing = state.rows.filter((c) => c.met === false).length;
  return (
    <span>
      {t(`status.${next}`)}
      {' · '}
      {missing === 0 ? t('list.next.ready') : t('list.next.missing', { count: missing })}
    </span>
  );
}

const KPI_CLASS =
  'rounded-r2 border border-line bg-surface px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';

/** Chiffres par statut : comptés par l'API avec le même filtre que la liste, jamais sur la page affichée. */
function StatusKpis({
  operatorId,
  selected,
  onSelect,
}: {
  operatorId: string;
  selected: EventStatus | '';
  onSelect: (s: EventStatus | '') => void;
}) {
  const t = useT(eventsMessages);
  const tc = useCommonT();
  const results = useQueries({
    queries: EVENT_STATUSES.map((s) => ({
      queryKey: ['bounded', 'listEvents', { operator_id: operatorId, status: s }, 'count'],
      queryFn: () => boundedCount('listEvents', { operator_id: operatorId, status: s }),
      staleTime: 30_000,
    })),
  });
  return (
    <section aria-label={t('list.kpi.title')} className="mb-4">
      <h2 className="mb-2 text-sm font-medium text-ink2">{t('list.kpi.title')}</h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {EVENT_STATUSES.map((s, i) => {
          const r = results[i];
          return (
            <li key={s}>
              <button
                type="button"
                className={`${KPI_CLASS} w-full ${selected === s ? 'border-ink' : ''}`}
                aria-pressed={selected === s}
                onClick={() => onSelect(selected === s ? '' : s)}
              >
                <span className="block text-[13px] text-ink2">{t(`status.${s}`)}</span>
                <span className="mt-1 block font-figures text-2xl/8 font-semibold text-ink">
                  {r?.data ? formatBounded(r.data, tc) : r?.isError ? '—' : '…'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
