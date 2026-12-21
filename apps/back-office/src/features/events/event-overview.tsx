'use client';
// Vue d'ensemble d'un événement (ORG-03) : cartes indépendantes, une lecture et une erreur par carte. Valeurs de
// l'API seulement : aucun total, pourcentage ni solde calculé ici. Chaque carte passe par `can(op)` avant sa lecture.
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { HourlyBars } from '@/components/hourly-bars';
import { useBoundedCount, useBoundedItems, formatBounded } from '@/lib/api/bounded-count';
import { hourlyBuckets } from '@/lib/hourly';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyFigures } from '@/components/ui/key-figures';
import { DateTime } from '@/components/date-time';
import { Icon, type IconName } from '@/components/ui/icon';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { bffGet } from '@/lib/api/bff-client';
import type { OperationId } from '@/generated/operation-roles';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { SalesChart } from '@/features/event-charts/sales-chart';
import { useChart } from '@/features/event-charts/use-chart';
import { anomaliesMessages } from '@/features/anomalies/messages';
import { anomalyLabel, conditionAction, conditionLabel } from './condition-labels';
import { useStaff } from '@/lib/staff/staff-context';
import { eventsMessages } from './messages';
import { nextStatus } from './next-step';

type Ev = Ok<'getEvent'>;

/** Vrai pour l'organisateur : sert à masquer les actions nouvelles (confort : l'API juge). */
export function useIsOrganizer(): boolean {
  return useStaff().roles.has('ORGANIZER_ADMIN');
}

const LINK_CLASS =
  'inline-flex h-9 items-center gap-2 rounded-r border border-line2 bg-surface px-4 text-sm font-medium text-ink hover:bg-sunk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';

/** Liens vers les pages nouvelles (réglages, hors ligne, clôture) : organisateur seulement. */
export function ManageLinks({ eventId }: { eventId: string }) {
  const t = useT(eventsMessages);
  const locale = useLocale();
  const isOrganizer = useIsOrganizer();
  if (!isOrganizer) return null;
  const base = `/${locale}/events/${encodeURIComponent(eventId)}`;
  const items: Array<{ href: string; label: string; icon: IconName }> = [
    { href: `${base}/settings`, label: t('overview.settings'), icon: 'settings' },
    { href: `${base}/offline`, label: t('overview.offline'), icon: 'smartphone' },
    { href: `${base}/closing`, label: t('overview.closing'), icon: 'file-text' },
  ];
  return (
    <nav aria-label={t('overview.manage')} className="mb-6 flex flex-wrap gap-3">
      {items.map((l) => (
        <Link key={l.href} href={l.href} className={LINK_CLASS}>
          <Icon name={l.icon} size={16} />
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

function CardShell({
  id,
  title,
  children,
  error,
  onRetry,
  pending,
}: {
  id?: string;
  title: string;
  children?: ReactNode;
  error?: unknown;
  onRetry?: () => void;
  pending?: boolean;
}) {
  const tc = useCommonT();
  return (
    <Card id={id} className="mb-6">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {error ? <ErrorBanner error={error} onRetry={onRetry} /> : null}
        {pending && !error ? <span>{tc('loading')}</span> : null}
        {!error && !pending ? children : null}
      </CardContent>
    </Card>
  );
}

function useCardRead<T>(op: OperationId, key: string, params: Record<string, string | number>) {
  const { operatorId, can } = useStaff();
  return useQuery({
    queryKey: ['event-overview', key, operatorId, params],
    queryFn: () => bffGet<T>(op as never, params),
    enabled: can(op),
  });
}

/** Cartes nouvelles de la fiche ; chacune n'existe que si le rôle a l'opération de lecture (B3). */
export function EventOverviewCards({ ev }: { ev: Ev }) {
  const { can } = useStaff();
  return (
    <>
      {/* Totaux de l'API ; la liste bornée ne sert plus qu'aux rôles sans les graphes (superviseur). */}
      {can('getEventActivityChart') ? (
        <SalesCard ev={ev} />
      ) : can('listEventSales') ? (
        <SalesByHourCard ev={ev} />
      ) : null}
      {can('listAnomalies') || can('getEventStatusConditions') ? <TodoCard ev={ev} /> : null}
      {can('getEventStatusConditions') ? <ConditionsCard ev={ev} /> : null}
      {can('getEventRemainingBalances') ? <BalancesCard ev={ev} /> : null}
      {can('getEventOfflineRisk') ? <OfflineRiskCard ev={ev} /> : null}
      {can('listAnomalies') ? <AnomaliesCard ev={ev} /> : null}
      {can('listDevices') ? <DevicesCard ev={ev} /> : null}
    </>
  );
}

function ConditionsCard({ ev }: { ev: Ev }) {
  const t = useT(eventsMessages);
  const { operatorId } = useStaff();
  const q = useCardRead<Ok<'getEventStatusConditions'>>('getEventStatusConditions', 'conditions', {
    operator_id: operatorId,
    event_id: ev.event_id,
  });
  const rows = Array.isArray(q.data) ? q.data : [];
  return (
    <CardShell
      id="conditions"
      title={t('overview.conditions')}
      error={q.error}
      onRetry={() => void q.refetch()}
      pending={q.isPending}
    >
      {rows.length === 0 ? (
        <p className="text-sm text-ink2">{t('overview.conditions.empty')}</p>
      ) : (
        <ul className="divide-y divide-line text-sm">
          {rows.map((c) => (
            <li key={c.code} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <span className="font-medium text-ink" title={c.code}>
                  {conditionLabel(t, c.code)}
                </span>
                <span className="ml-2 text-ink2">{c.detail}</span>
              </span>
              <Badge tone={c.met === true ? 'ok' : c.met === false ? 'warn' : 'neutral'}>
                {c.met === true
                  ? t('overview.condition.met')
                  : c.met === false
                    ? t('overview.condition.unmet')
                    : t('overview.condition.pending')}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </CardShell>
  );
}

function BalancesCard({ ev }: { ev: Ev }) {
  const t = useT(eventsMessages);
  const { operatorId } = useStaff();
  const q = useCardRead<Ok<'getEventRemainingBalances'>>('getEventRemainingBalances', 'balances', {
    operator_id: operatorId,
    event_id: ev.event_id,
  });
  const d = q.data as Partial<Ok<'getEventRemainingBalances'>> | undefined;
  const na = t('overview.unavailable');
  const money = (v: number | undefined) =>
    typeof v === 'number' ? <Money minor={v} currency={d?.currency ?? ev.currency} figures /> : na;
  return (
    <CardShell
      title={t('overview.balances')}
      error={q.error}
      onRetry={() => void q.refetch()}
      pending={q.isPending}
    >
      <KeyFigures
        items={[
          { label: t('overview.balances.paid'), value: money(d?.paid_total) },
          { label: t('overview.balances.promo'), value: money(d?.promo_total) },
          {
            label: t('overview.balances.wallets'),
            value: typeof d?.wallet_count === 'number' ? String(d.wallet_count) : na,
          },
          {
            label: t('overview.balances.asOf'),
            value: d?.as_of ? <DateTime iso={d.as_of} timeZone={ev.timezone} /> : na,
          },
        ]}
      />
    </CardShell>
  );
}

function OfflineRiskCard({ ev }: { ev: Ev }) {
  const t = useT(eventsMessages);
  const q = useCardRead<Ok<'getEventOfflineRisk'>>('getEventOfflineRisk', 'risk', {
    event_id: ev.event_id,
  });
  const d = q.data as Partial<Ok<'getEventOfflineRisk'>> | undefined;
  const na = t('overview.unavailable');
  return (
    <CardShell
      title={t('overview.risk')}
      error={q.error}
      onRetry={() => void q.refetch()}
      pending={q.isPending}
    >
      <KeyFigures
        items={[
          {
            label: t('overview.risk.max'),
            value:
              typeof d?.max_total_risk === 'number' ? (
                <Money minor={d.max_total_risk} currency={d.currency ?? ev.currency} figures />
              ) : (
                na
              ),
          },
          {
            label: t('overview.risk.devices'),
            value: typeof d?.offline_devices === 'number' ? String(d.offline_devices) : na,
          },
          {
            label: t('overview.risk.computedAt'),
            value: d?.computed_at ? <DateTime iso={d.computed_at} timeZone={ev.timezone} /> : na,
          },
        ]}
      />
    </CardShell>
  );
}

const SHOWN = 5;

function AnomaliesCard({ ev }: { ev: Ev }) {
  const t = useT(eventsMessages);
  const ta = useT(anomaliesMessages);
  const locale = useLocale();
  const q = useCardRead<Ok<'listAnomalies'>>('listAnomalies', 'anomalies', {
    event_id: ev.event_id,
    status: 'OPEN',
    limit: SHOWN,
  });
  const rows = Array.isArray(q.data?.data) ? q.data.data : [];
  return (
    <CardShell
      title={t('overview.anomalies')}
      error={q.error}
      onRetry={() => void q.refetch()}
      pending={q.isPending}
    >
      {rows.length === 0 ? (
        <p className="text-sm text-ink2">{t('overview.anomalies.none')}</p>
      ) : (
        <ul className="divide-y divide-line text-sm">
          {rows.map((a) => (
            <li key={a.anomaly_id} className="flex justify-between gap-2 py-2">
              <span className="font-medium text-ink" title={a.kind}>
                {anomalyLabel(ta, a.kind)}
              </span>
              <DateTime iso={a.created_at} timeZone={ev.timezone} />
            </li>
          ))}
        </ul>
      )}
      {q.data?.has_more ? (
        <p className="mt-2 text-sm text-ink2">
          {t('overview.anomalies.more')}{' '}
          <Link
            className="underline"
            href={`/${locale}/anomalies?eventId=${encodeURIComponent(ev.event_id)}`}
          >
            {t('overview.anomalies.all')}
          </Link>
        </p>
      ) : null}
    </CardShell>
  );
}

function DevicesCard({ ev }: { ev: Ev }) {
  const t = useT(eventsMessages);
  const locale = useLocale();
  const q = useCardRead<Ok<'listDevices'>>('listDevices', 'devices', {
    event_id: ev.event_id,
    limit: SHOWN,
  });
  const rows = Array.isArray(q.data?.data) ? q.data.data : [];
  return (
    <CardShell
      title={t('overview.devices')}
      error={q.error}
      onRetry={() => void q.refetch()}
      pending={q.isPending}
    >
      {rows.length === 0 ? (
        <p className="text-sm text-ink2">{t('overview.devices.none')}</p>
      ) : (
        <ul className="divide-y divide-line text-sm">
          {rows.map((d) => (
            <li key={d.device_id} className="flex justify-between gap-2 py-2">
              <span className="font-medium text-ink">{d.station_name || d.serial}</span>
              <Badge tone={d.status === 'ACTIVE' ? 'ok' : 'warn'}>{d.status}</Badge>
            </li>
          ))}
        </ul>
      )}
      {q.data?.has_more ? (
        <p className="mt-2 text-sm text-ink2">
          {t('overview.devices.more')}{' '}
          <Link
            className="underline"
            href={`/${locale}/devices?eventId=${encodeURIComponent(ev.event_id)}`}
          >
            {t('overview.devices.all')}
          </Link>
        </p>
      ) : null}
    </CardShell>
  );
}

function SalesCard({ ev }: { ev: Ev }) {
  const t = useT(eventsMessages);
  const q = useChart('getEventActivityChart', ev.event_id, { period: 'EVENT' });
  if (q.data?.sales) return <SalesChart data={q.data} />;
  return (
    <CardShell
      title={t('overview.salesByHour')}
      error={q.error}
      onRetry={() => void q.refetch()}
      pending={q.isPending}
    />
  );
}

function SalesByHourCard({ ev }: { ev: Ev }) {
  const t = useT(eventsMessages);
  const q = useBoundedItems<Ok<'listEventSales'>['data'][number]>('listEventSales', {
    event_id: ev.event_id,
    status: 'VALID',
  });
  const buckets = hourlyBuckets(q.data?.items ?? [], ev.timezone);
  return (
    <CardShell
      title={t('overview.salesByHour')}
      error={q.error}
      onRetry={() => void q.refetch()}
      pending={q.isPending}
    >
      <HourlyBars
        buckets={buckets}
        capped={q.data?.capped ?? false}
        timeZoneKnown={!!ev.timezone}
        title={t('overview.salesByHour')}
      />
    </CardShell>
  );
}

interface TodoItem {
  kind: 'anomalies' | 'condition';
  label: string;
  href: string;
}

function TodoCard({ ev }: { ev: Ev }) {
  const t = useT(eventsMessages);
  const tc = useCommonT();
  const locale = useLocale();
  const { can, operatorId } = useStaff();
  const canAnomalies = can('listAnomalies');
  const canConditions = can('getEventStatusConditions');
  const next = nextStatus(ev.status);
  const anomalies = useBoundedCount(
    'listAnomalies',
    { event_id: ev.event_id, status: 'OPEN' },
    { enabled: canAnomalies },
  );
  // Même clé et mêmes paramètres que `ConditionsCard` : une seule lecture partagée par le cache.
  const conditions = useCardRead<Ok<'getEventStatusConditions'>>(
    'getEventStatusConditions',
    'conditions',
    { operator_id: operatorId, event_id: ev.event_id },
  );
  const items: TodoItem[] = [];
  if (canAnomalies && anomalies.data && anomalies.data.count > 0) {
    items.push({
      kind: 'anomalies',
      label: t('overview.todo.anomalies', { count: formatBounded(anomalies.data, tc) }),
      href: `/${locale}/anomalies?eventId=${encodeURIComponent(ev.event_id)}`,
    });
  }
  if (canConditions && next && Array.isArray(conditions.data)) {
    for (const c of conditions.data) {
      if (c.met === false) {
        items.push({
          kind: 'condition',
          label: t('overview.todo.condition', {
            label: conditionLabel(t, c.code),
            action: conditionAction(t, c.code, c.detail),
          }),
          href: `/${locale}/events/${encodeURIComponent(ev.event_id)}#conditions`,
        });
      }
    }
  }
  const pending =
    (canAnomalies && anomalies.isPending && !anomalies.error) ||
    (canConditions && !!next && conditions.isPending && !conditions.error);
  return (
    <CardShell title={t('overview.todo')} pending={pending && items.length === 0}>
      {anomalies.error ? (
        <ErrorBanner error={anomalies.error} onRetry={() => void anomalies.refetch()} />
      ) : null}
      {conditions.error && next ? (
        <ErrorBanner error={conditions.error} onRetry={() => void conditions.refetch()} />
      ) : null}
      {items.length === 0 && !anomalies.error && !(conditions.error && next) ? (
        <p className="text-sm text-ink2">{t('overview.todo.none')}</p>
      ) : (
        <ul className="divide-y divide-line text-sm">
          {items.map((i) => (
            <li key={i.kind + i.label} className="py-2">
              <Link className="underline" href={i.href}>
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </CardShell>
  );
}
