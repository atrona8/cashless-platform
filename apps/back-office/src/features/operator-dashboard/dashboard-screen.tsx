'use client';
// OPE-01 : tableau de bord du prestataire. Tous les chiffres sont rendus tels que l'API les donne :
// aucune somme ni aucun total n'est calculé ici (indicateurs approchés, décision du porteur).
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyFigures } from '@/components/ui/key-figures';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { OPERATOR_DASHBOARD_MESSAGES } from './messages';

type Dashboard = Ok<'getOperatorDashboard'>;
type LiveEvent = Dashboard['live_events'][number];

export function DashboardScreen() {
  return (
    <RequireOperation op="getOperatorDashboard">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(OPERATOR_DASHBOARD_MESSAGES);
  const tc = useCommonT();
  const { operatorId } = useStaff();
  const q = useQuery({
    queryKey: ['getOperatorDashboard', operatorId],
    queryFn: () => bffGet<Dashboard>('getOperatorDashboard', { operator_id: operatorId }),
  });
  return (
    <>
      <PageHeader title={t('title')} />
      {q.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.data ? <Loaded d={q.data} /> : null}
    </>
  );
}

function Loaded({ d }: { d: Dashboard }) {
  const t = useT(OPERATOR_DASHBOARD_MESSAGES);
  const locale = useLocale();
  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-ink2">
        {t('subtitle', { date: formatDateTime(d.generated_at, undefined, locale) })}
      </p>
      <KeyFigures
        items={[
          {
            label: t('fig.events'),
            value: d.events_live,
            hint: t('fig.events.hint', { n: d.organizers_live }),
          },
          {
            label: t('fig.topups'),
            value:
              d.topups_today.length === 0 ? (
                <span className="text-base font-normal text-ink2">{t('fig.topups.none')}</span>
              ) : (
                <ul className="text-base font-normal">
                  {d.topups_today.map((x) => (
                    <li key={x.currency}>
                      <Money figures minor={x.total} currency={x.currency} />
                      <span className="block text-[12.5px] text-ink3">
                        {t('fig.topups.app')}
                        <Money minor={x.app} currency={x.currency} />
                      </span>
                    </li>
                  ))}
                </ul>
              ),
          },
          {
            label: t('fig.devices'),
            value: (
              <span className="text-base font-normal">
                {t('fig.devices.value', { online: d.devices.online, offline: d.devices.offline })}
              </span>
            ),
          },
          {
            label: t('fig.payouts'),
            value: (
              <span className="text-base font-normal">
                {t('fig.payouts.value', {
                  toValidate: d.payouts_to_process.to_validate,
                  toPay: d.payouts_to_process.to_pay,
                })}
              </span>
            ),
          },
        ]}
      />
      {d.alerts.length > 0 ? <Alerts alerts={d.alerts} /> : null}
      <Card>
        <CardHeader>
          <CardTitle>{t('events.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable<LiveEvent>
            emptyText={t('events.empty')}
            rows={d.live_events}
            rowKey={(e) => e.event_id}
            columns={[
              {
                key: 'event',
                header: t('col.event'),
                cell: (e) => <ObjectLabel type="event" id={e.event_id} name={e.name} />,
              },
              {
                key: 'organizer',
                header: t('col.organizer'),
                cell: (e) => (
                  <ObjectLabel type="organizer" id={e.organizer_id} name={e.organizer_name} />
                ),
              },
              {
                key: 'ends',
                header: t('col.endsAt'),
                cell: (e) => formatDateTime(e.ends_at, undefined, locale),
              },
              {
                key: 'topups',
                header: t('col.topups'),
                cell: (e) => (
                  <>
                    <Money minor={e.topups_today} currency={e.currency} />
                    <span className="block text-[12.5px] text-ink3">
                      {t('fig.topups.app')}
                      <Money minor={e.topups_today_app} currency={e.currency} />
                    </span>
                  </>
                ),
              },
              { key: 'anomalies', header: t('col.anomalies'), cell: (e) => e.open_anomalies },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}

function Alerts({ alerts }: { alerts: Dashboard['alerts'] }) {
  const t = useT(OPERATOR_DASHBOARD_MESSAGES);
  const locale = useLocale();
  return (
    <section aria-label={t('alerts.title')} className="flex flex-col gap-2">
      {alerts.map((a) => {
        const href =
          a.kind === 'APP_TOPUP_TO_REFUND'
            ? `/${locale}/app-ledger`
            : a.event_id
              ? `/${locale}/events/${a.event_id}`
              : null;
        return (
          <Banner key={`${a.kind}-${a.event_id ?? ''}`} tone="warn">
            <span>
              {t(`alert.${a.kind}`, { count: a.count })}{' '}
              {href ? (
                <Link href={href} className="underline">
                  {t(`alert.${a.kind}.link`)}
                </Link>
              ) : null}
            </span>
          </Banner>
        );
      })}
    </section>
  );
}
