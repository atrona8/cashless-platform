'use client';
import { useBackToEvent } from '@/components/back-to-event';
import { Inject, MARK } from '@/features/coherence/inject';
import { useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { Combobox } from '@/components/ui/combobox';
import { DateField } from '@/components/ui/date-field';
import { Label } from '@/components/ui/label';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Loading } from '@/features/events/loading';
import { Money } from '@/components/money';
import { formatBounded, useBoundedCount } from '@/lib/api/bounded-count';
import { useCursorList } from '@/lib/api/use-cursor-list';
import Link from 'next/link';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { useEvent } from '@/features/events/use-event';
import { localToUtcIso } from '@/features/events/zoned';
import { ShortId } from '@/features/sales/short-id';
import { ClassifyDialog } from './classify-dialog';
import { ANOMALY_KINDS, kindMessageKey, type Anomaly } from './kinds';
import { anomaliesMessages } from './messages';
import { ObjectLabel } from '@/components/object-label';

/** `extra` : bloc posé sous l'en-tête (la page y met la tuile du compte d'attente, ORG-15). */
export function AnomaliesList({ eventId, extra }: { eventId?: string; extra?: ReactNode }) {
  return (
    <RequireOperation op="listAnomalies">
      <AnomaliesTable eventId={eventId} extra={extra} />
    </RequireOperation>
  );
}

function AnomaliesTable({ eventId, extra }: { eventId?: string; extra?: ReactNode }) {
  const t = useT(anomaliesMessages);
  const locale = useLocale();
  const { can } = useStaff();
  const event = useEvent(eventId);
  const back = useBackToEvent(eventId);
  const timeZone = event.data?.timezone;
  const [status, setStatus] = useState<Anomaly['status'] | ''>('');
  const [kind, setKind] = useState<Anomaly['kind'] | ''>('');
  const [fromDraft, setFromDraft] = useState('');
  const [toDraft, setToDraft] = useState('');
  const [period, setPeriod] = useState<{ from?: string; to?: string }>({});
  const [classifying, setClassifying] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'info' | 'warn'; text: string } | null>(null);

  const list = useCursorList<Anomaly>('listAnomalies', {
    event_id: eventId,
    kind: kind || undefined,
    status: status || undefined,
    from: period.from,
    to: period.to,
  });
  // Source unique : la même condition décide du bouton de classement et de l'état « À traiter ».
  const canClassify = (a: Anomaly) => !a.classification && a.classifiable && can('classifyAnomaly');
  const canResolve = (a: Anomaly) =>
    a.status === 'OPEN' &&
    a.resolvable === true &&
    !a.resolution &&
    can('requestAnomalyResolution');
  const awaiting = (a: Anomaly) =>
    a.status === 'OPEN' && Boolean(a.resolution) && can('requestAnomalyResolution');
  const detailHref = (a: Anomaly) =>
    `/${locale}/anomalies/${a.anomaly_id}${a.event_id ? `?eventId=${a.event_id}` : ''}`;
  const firstLoad = list.loading && list.items.length === 0;
  const kindLabel = (k: string) => {
    const key = kindMessageKey(k, anomaliesMessages.fr);
    return key ? t(key) : k;
  };

  const kindOptions = [
    { value: '', label: t('filter.all') },
    ...ANOMALY_KINDS.map((k) => ({ value: k, label: kindLabel(k) })),
  ];

  return (
    <>
      <PageHeader title={t('list.title')} subtitle={event.data?.name} back={back} />
      {extra}
      {eventId ? <KpiTiles eventId={eventId} kind={kind} period={period} /> : null}
      <form
        className="mb-4 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setPeriod({
            from: localToUtcIso(fromDraft, timeZone),
            to: localToUtcIso(toDraft, timeZone),
          });
        }}
      >
        <div>
          <Label htmlFor="an-status">{t('filter.status')}</Label>
          <select
            id="an-status"
            className="mt-1 h-9 rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
            value={status}
            onChange={(e) => setStatus(e.target.value as Anomaly['status'] | '')}
          >
            <option value="">{t('filter.all')}</option>
            <option value="OPEN">{t('status.OPEN')}</option>
            <option value="RESOLVED">{t('status.RESOLVED')}</option>
          </select>
        </div>
        <div className="w-64">
          <Combobox
            id="an-kind"
            label={t('filter.kind')}
            options={kindOptions}
            value={kind}
            onChange={(v) => setKind((v ?? '') as Anomaly['kind'] | '')}
            emptyText={t('combo.empty')}
          />
        </div>
        <DateField
          id="an-from"
          kind="datetime"
          label={t('filter.from')}
          value={fromDraft || null}
          onChange={(v) => setFromDraft(v ?? '')}
        />
        <DateField
          id="an-to"
          kind="datetime"
          label={t('filter.to')}
          value={toDraft || null}
          onChange={(v) => setToDraft(v ?? '')}
        />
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
      {!timeZone && !(eventId && event.isPending) ? (
        <p className="mb-3 text-xs text-ink3">{t('list.browserZone')}</p>
      ) : null}
      {notice ? (
        <Banner tone={notice.tone} className="mb-3" role="status">
          {notice.text}
        </Banner>
      ) : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {firstLoad ? <Loading /> : null}
      {!list.error && !firstLoad ? (
        <DataTable<Anomaly>
          emptyText={t('list.empty')}
          rows={list.items}
          rowKey={(a) => a.anomaly_id}
          columns={[
            {
              key: 'date',
              header: t('col.date'),
              cell: (a) => <DateTime iso={a.created_at} timeZone={timeZone} />,
            },
            { key: 'kind', header: t('col.kind'), cell: (a) => kindLabel(a.kind) },
            {
              key: 'status',
              header: t('col.status'),
              cell: (a) => <StatusCell a={a} toTreat={canClassify(a) || canResolve(a)} />,
            },
            {
              key: 'amount',
              header: t('col.amount'),
              cell: (a) =>
                a.amount === null || !a.currency ? (
                  '—'
                ) : (
                  <Money minor={a.amount} currency={a.currency} />
                ),
            },
            {
              key: 'event',
              header: t('col.event'),
              cell: (a) =>
                a.event_id ? (
                  <ObjectLabel type="event" id={a.event_id} />
                ) : (
                  <ShortId id={a.event_id} />
                ),
            },
            { key: 'media', header: t('col.media'), cell: (a) => <ShortId id={a.media_id} /> },
            {
              key: 'device',
              header: t('col.device'),
              cell: (a) =>
                a.device_id ? (
                  <ObjectLabel type="device" id={a.device_id} />
                ) : (
                  <ShortId id={a.device_id} />
                ),
            },
            {
              key: 'tx',
              header: t('col.transaction'),
              cell: (a) => <ShortId id={a.transaction_id} />,
            },
            {
              key: 'classifiable',
              header: t('col.classifiable'),
              cell: (a) => (
                <Badge tone={a.classifiable ? 'info' : 'neutral'}>
                  {t(a.classifiable ? 'classifiable.yes' : 'classifiable.no')}
                </Badge>
              ),
            },
            {
              key: 'detail',
              header: t('col.detail'),
              cell: (a) => (
                <Link className="text-ink underline" href={detailHref(a)}>
                  {t('detail.link')}
                </Link>
              ),
            },
            {
              key: 'action',
              header: t('col.action'),
              cell: (a) =>
                a.classification ? (
                  <div className="text-xs">
                    <div>{t('classified.reason', { reason: a.classification.reason })}</div>
                    <div className="text-ink3">
                      <Inject
                        text={t('classified.by', { id: MARK })}
                        node={<ObjectLabel type="user" id={a.classification.classified_by} />}
                      />{' '}
                      <DateTime iso={a.classification.classified_at} timeZone={timeZone} />
                    </div>
                  </div>
                ) : canClassify(a) ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setNotice(null);
                      setClassifying(a.anomaly_id);
                    }}
                  >
                    {t('classify.button')}
                  </Button>
                ) : canResolve(a) || awaiting(a) ? (
                  <Link className="text-ink underline" href={detailHref(a)}>
                    {t(awaiting(a) ? 'resolve.awaiting' : 'resolve.link')}
                  </Link>
                ) : null,
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {!list.hasMore && !list.error && !firstLoad && list.items.length > 0 ? (
        <p className="mt-4 text-center text-sm text-ink3">{t('list.end')}</p>
      ) : null}
      {classifying ? (
        <ClassifyDialog
          anomalyId={classifying}
          onClose={() => setClassifying(null)}
          onDone={() => {
            setClassifying(null);
            setNotice({ tone: 'info', text: t('classify.done') });
            list.reload();
          }}
          onConflict={() => {
            setClassifying(null);
            setNotice({ tone: 'warn', text: t('classify.alreadyDone') });
            list.reload();
          }}
        />
      ) : null}
    </>
  );
}

/** État en mot coloré : « À traiter » (or) quand la personne peut classer, sinon ouverte (orange) ou traitée. */
function StatusCell({ a, toTreat }: { a: Anomaly; toTreat: boolean }) {
  const t = useT(anomaliesMessages);
  if (a.status === 'OPEN' && toTreat) return <Badge tone="gold">{t('status.toTreat')}</Badge>;
  return <Badge tone={a.status === 'OPEN' ? 'warn' : 'ok'}>{t(`status.${a.status}`)}</Badge>;
}

/** Chiffres clés : mêmes filtres que la liste (type, période), un statut par tuile ; plafond de 500 (NFR-001). */
function KpiTiles({
  eventId,
  kind,
  period,
}: {
  eventId: string;
  kind: Anomaly['kind'] | '';
  period: { from?: string; to?: string };
}) {
  const t = useT(anomaliesMessages);
  const tc = useCommonT();
  const filters = { event_id: eventId, kind: kind || undefined, from: period.from, to: period.to };
  const open = useBoundedCount('listAnomalies', { ...filters, status: 'OPEN' });
  const resolved = useBoundedCount('listAnomalies', { ...filters, status: 'RESOLVED' });
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 sm:max-w-md" data-testid="anomalies-kpi">
      {[
        { id: 'open', label: t('kpi.open'), q: open },
        { id: 'resolved', label: t('kpi.resolved'), q: resolved },
      ].map(({ id, label, q }) => (
        <div key={id} className="rounded-r2 border border-line bg-surface p-3">
          <div className="text-xs text-ink3">{label}</div>
          <div className="mt-1 text-xl font-semibold text-ink" data-testid={`kpi-${id}`}>
            {q.data ? formatBounded(q.data, tc) : '—'}
          </div>
          {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
        </div>
      ))}
    </div>
  );
}
