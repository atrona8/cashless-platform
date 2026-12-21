'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EventTrack, EVENT_STEPS } from '@/components/ui/event-track';
import { KeyFigures } from '@/components/ui/key-figures';
import { KeyValueList } from '@/components/ui/key-value';
import { Icon, type IconName } from '@/components/ui/icon';
import { DateTime } from '@/components/date-time';
import { ObjectLabel } from '@/components/object-label';
import { EmptyState } from '@/components/empty-state';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Loading } from './loading';
import type { ReactNode } from 'react';
import { Money } from '@/components/money';
import { CONFIG_MESSAGES } from '@/features/config/messages';
import { catalogEntry } from '@/features/config/settings-catalog';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { EventOverviewCards, ManageLinks } from './event-overview';
import { SingleAdminWarning } from './single-admin-warning';
import { useEvent } from './use-event';
import { eventsMessages } from './messages';
import { EVENT_STATUSES, eventStatusTone } from './status';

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

  const links: Array<{ key: string; href: string; label: string; icon: IconName }> = [];
  const q1 = `eventId=${encodeURIComponent(ev.event_id)}`;
  if (can('listEventSales'))
    links.push({
      key: 'sales',
      href: `/${locale}/sales?${q1}`,
      label: t('links.sales'),
      icon: 'banknote',
    });
  if (can('listAnomalies'))
    links.push({
      key: 'an',
      href: `/${locale}/anomalies?${q1}`,
      label: t('links.anomalies'),
      icon: 'triangle-alert',
    });
  if (can('getPartyStatement') || can('getEventRemainingBalances'))
    links.push({
      key: 'fin',
      href: `/${locale}/finance/${encodeURIComponent(ev.event_id)}`,
      label: t('links.finance'),
      icon: 'file-text',
    });
  if (can('listDevices'))
    links.push({
      key: 'dev',
      href: `/${locale}/devices?${q1}`,
      label: t('links.devices'),
      icon: 'smartphone',
    });

  if (can('getEventActivityChart'))
    links.push({
      key: 'charts',
      href: `/${locale}/events/${encodeURIComponent(ev.event_id)}/charts`,
      label: t('links.charts'),
      icon: 'layout-dashboard',
    });

  if (can('getEventAudienceStats'))
    links.push({
      key: 'aud',
      href: `/${locale}/events/${encodeURIComponent(ev.event_id)}/audience`,
      label: t('links.audience'),
      icon: 'users',
    });

  const dateCell = (iso: string | null) =>
    iso ? <DateTime iso={iso} timeZone={ev.timezone} /> : t('detail.noDate');

  const trackLabels = Object.fromEntries(EVENT_STEPS.map((s) => [s, t(`status.${s}`)])) as Record<
    (typeof EVENT_STEPS)[number],
    string
  >;
  const known = (EVENT_STATUSES as string[]).includes(ev.status);

  return (
    <>
      <PageHeader
        back={{ href: `/${locale}/events`, label: t('detail.back') }}
        title={ev.name}
        subtitle={ev.timezone}
        actions={
          <Badge tone={eventStatusTone(ev.status)}>
            {known ? t(`status.${ev.status}`) : ev.status}
          </Badge>
        }
      />
      <div className="mb-6">
        <EventTrack
          status={ev.status}
          labels={trackLabels}
          unknownLabel={t('track.unknown')}
          stepLabel={(n) => t('track.step', { n })}
          ariaLabel={t('track.title')}
        />
      </div>
      <div className="mb-6">
        <KeyFigures
          items={[
            { label: t('detail.starts'), value: dateCell(ev.starts_at) },
            { label: t('detail.ends'), value: dateCell(ev.ends_at) },
            { label: t('detail.currency'), value: ev.currency },
          ]}
        />
      </div>
      <Card className="mb-6">
        <CardContent>
          <KeyValueList
            items={[
              {
                label: t('detail.organizer'),
                value: <ObjectLabel type="organizer" id={ev.organizer_id} />,
              },
              { label: t('detail.timezone'), value: ev.timezone },
            ]}
          />
        </CardContent>
      </Card>
      {ev.status === 'CLOSED' ? null : <SingleAdminWarning organizerId={ev.organizer_id} />}
      <ManageLinks eventId={ev.event_id} />
      {links.length > 0 ? (
        <nav aria-label={t('links.title')} className="mb-6 flex flex-wrap gap-3">
          {links.map((l) => (
            <Link
              key={l.key}
              href={l.href}
              className="inline-flex h-9 items-center gap-2 rounded-r border border-line2 bg-surface px-4 text-sm font-medium text-ink hover:bg-sunk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <Icon name={l.icon} size={16} />
              {l.label}
            </Link>
          ))}
        </nav>
      ) : null}
      <EventOverviewCards ev={ev} />
      {can('getResolvedEventConfig') ? (
        <ResolvedConfig eventId={eventId} currency={ev.currency} />
      ) : null}
    </>
  );
}

/** Clé brute (`reversal_window_minutes`) en texte lisible quand aucun libellé n'existe encore. */
function humanize(key: string): string {
  const text = key.replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * « Configuration en vigueur » pour un lecteur non technique (demande du porteur du 10/12/2026) : nom et aide du
 * catalogue de la configuration, valeurs par leur libellé (oui/non, montants avec devise), niveau qui l'a réglée.
 */
function ResolvedConfig({ eventId, currency }: { eventId: string; currency: string }) {
  const t = useT(eventsMessages);
  const tcfg = useT(CONFIG_MESSAGES);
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
  const known = (messages: Record<string, string>, key: string) => key in messages;
  const label = (key: string): string => {
    if (known(CONFIG_MESSAGES.fr, `setting.${key}.label`)) return tcfg(`setting.${key}.label`);
    if (known(eventsMessages.fr, `config.key.${key}`)) return t(`config.key.${key}`);
    return humanize(key);
  };
  const help = (key: string): string | null =>
    known(CONFIG_MESSAGES.fr, `setting.${key}.help`) ? tcfg(`setting.${key}.help`) : null;
  const one = (key: string, v: unknown): string => {
    if (typeof v === 'boolean') return v ? t('config.yes') : t('config.no');
    if (typeof v === 'string' && known(CONFIG_MESSAGES.fr, `enum.${key}.${v}`))
      return tcfg(`enum.${key}.${v}`);
    if (typeof v === 'string' && /^[A-Z][A-Z_]+$/.test(v)) return humanize(v);
    if (typeof v === 'string' || typeof v === 'number') return String(v);
    return JSON.stringify(v);
  };
  const value = (key: string, v: unknown): ReactNode => {
    if (v === null || v === undefined) return '—';
    if (catalogEntry(key)?.type.kind === 'amount' && typeof v === 'number')
      return <Money minor={v} currency={currency} />;
    if (Array.isArray(v))
      return v.length === 0 ? t('config.none') : v.map((x) => one(key, x)).join(', ');
    return one(key, v);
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
          <dl className="divide-y divide-line text-sm">
            {entries.map(([key, v]) => (
              <div key={key} className="grid gap-1 py-2 sm:grid-cols-3">
                <dt className="text-ink2" title={key}>
                  <span className="block">{label(key)}</span>
                  {help(key) ? <span className="block text-xs text-ink3">{help(key)}</span> : null}
                </dt>
                <dd className="font-medium break-words text-ink">{value(key, v.value)}</dd>
                <dd className="flex flex-wrap items-center gap-2 text-xs text-ink3">
                  <span>
                    {v.level
                      ? t('config.level', {
                          level: known(eventsMessages.fr, `config.levelName.${v.level}`)
                            ? t(`config.levelName.${v.level}`)
                            : humanize(v.level),
                        })
                      : t('config.default')}
                  </span>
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
