'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DateTime } from '@/components/date-time';
import { EmptyState } from '@/components/empty-state';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Loading } from './loading';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { useEvent } from './use-event';
import { eventsMessages } from './messages';
import { eventStatusTone } from './status';

export function EventDetail({ eventId }: { eventId: string }) {
  return (
    <RequireOperation op="getEvent">
      <EventDetailBody eventId={eventId} />
    </RequireOperation>
  );
}

function EventDetailBody({ eventId }: { eventId: string }) {
  const t = useT(eventsMessages);
  const locale = useLocale();
  const { can } = useStaff();
  const q = useEvent(eventId);
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const ev = q.data;
  if (!ev) return <Loading />;

  const links: Array<{ key: string; href: string; label: string }> = [];
  const q1 = `eventId=${encodeURIComponent(ev.event_id)}`;
  if (can('listEventSales'))
    links.push({ key: 'sales', href: `/${locale}/sales?${q1}`, label: t('links.sales') });
  if (can('listAnomalies'))
    links.push({ key: 'an', href: `/${locale}/anomalies?${q1}`, label: t('links.anomalies') });
  if (can('getPartyStatement') || can('getEventRemainingBalances'))
    links.push({
      key: 'fin',
      href: `/${locale}/finance/${encodeURIComponent(ev.event_id)}`,
      label: t('links.finance'),
    });
  if (can('listDevices'))
    links.push({ key: 'dev', href: `/${locale}/devices?${q1}`, label: t('links.devices') });

  const dateCell = (iso: string | null) =>
    iso ? <DateTime iso={iso} timeZone={ev.timezone} /> : t('detail.noDate');

  return (
    <>
      <PageHeader
        title={ev.name}
        subtitle={ev.timezone}
        actions={<Badge tone={eventStatusTone(ev.status)}>{t(`status.${ev.status}`)}</Badge>}
      />
      <Card className="mb-6">
        <CardContent>
          <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
            <Item label={t('detail.organizer')} value={ev.organizer_id} />
            <Item label={t('detail.currency')} value={ev.currency} />
            <Item label={t('detail.starts')} value={dateCell(ev.starts_at)} />
            <Item label={t('detail.ends')} value={dateCell(ev.ends_at)} />
            <Item label={t('detail.timezone')} value={ev.timezone} />
          </dl>
        </CardContent>
      </Card>
      {links.length > 0 ? (
        <nav aria-label={t('links.title')} className="mb-6 flex flex-wrap gap-3">
          {links.map((l) => (
            <Link
              key={l.key}
              href={l.href}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-slate-50"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      ) : null}
      {can('getResolvedEventConfig') ? <ResolvedConfig eventId={eventId} /> : null}
    </>
  );
}

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-900">{value}</dd>
    </div>
  );
}

function show(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

function ResolvedConfig({ eventId }: { eventId: string }) {
  const t = useT(eventsMessages);
  const tc = useCommonT();
  const { operatorId } = useStaff();
  const q = useQuery({
    queryKey: ['event-config', operatorId, eventId],
    queryFn: () =>
      bffGet<Ok<'getResolvedEventConfig'>>('getResolvedEventConfig', {
        operator_id: operatorId,
        event_id: eventId,
      }),
  });
  /** Libellé traduit pour les clés connues, sinon la clé brute. */
  const label = (key: string): string => {
    const k = `config.key.${key}`;
    return k in eventsMessages.fr ? t(k) : key;
  };
  const entries = q.data ? Object.entries(q.data) : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('config.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
        {q.isPending ? <span>{tc('loading')}</span> : null}
        {q.data && entries.length === 0 ? <EmptyState text={t('config.empty')} /> : null}
        {entries.length > 0 ? (
          <dl className="divide-y divide-slate-100 text-sm">
            {entries.map(([key, v]) => (
              <div key={key} className="grid gap-1 py-2 sm:grid-cols-3">
                <dt className="text-slate-600">{label(key)}</dt>
                <dd className="font-medium break-all text-slate-900">{show(v.value)}</dd>
                <dd className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>
                    {v.level ? t('config.level', { level: v.level }) : t('config.default')}
                  </span>
                  {v.version !== null ? (
                    <span>{t('config.version', { version: v.version })}</span>
                  ) : null}
                  {v.provisional ? <Badge tone="warn">{t('config.provisional')}</Badge> : null}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </CardContent>
    </Card>
  );
}
