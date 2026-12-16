'use client';
// SUP-01 : poste de supervision, lecture seule. L'événement vient de l'espace `SUP` de la personne.
import Link from 'next/link';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatBounded, useBoundedItems } from '@/lib/api/bounded-count';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { SUPERVISION_MESSAGES } from './messages';
import { StandCallsCard } from './stand-calls-card';
import { useSupervisorEvents } from './use-supervisor-event';

type Device = components['schemas']['DeviceAdmin'];
const STATUSES = ['ACTIVE', 'SUSPENDED', 'REVOKED'] as const;
const LINK =
  'inline-flex h-9 items-center rounded-r border border-line2 bg-surface px-4 text-sm text-ink hover:bg-sunk';

export function SupervisionScreen() {
  return (
    <RequireOperation op="listEventBlockedVendors">
      <Desk />
    </RequireOperation>
  );
}

function Desk() {
  const t = useT(SUPERVISION_MESSAGES);
  const { current } = useSupervisorEvents();
  return (
    <>
      <PageHeader title={t('title')} />
      {current ? <Cards eventId={current} /> : <Banner tone="info">{t('noEvent')}</Banner>}
    </>
  );
}

function Cards({ eventId }: { eventId: string }) {
  const t = useT(SUPERVISION_MESSAGES);
  const locale = useLocale();
  const { can } = useStaff();
  return (
    <>
      {can('listEventStandCalls') ? <StandCallsCard eventId={eventId} /> : null}
      <div className="grid gap-4 lg:grid-cols-3">
        {can('listDevices') ? <DevicesCard eventId={eventId} /> : null}
        <BlockedCard eventId={eventId} />
        {can('searchMedia') ? (
          <Card>
            <CardHeader>
              <CardTitle>{t('card.wristbands')}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-3 text-sm text-ink2">{t('card.wristbands.text')}</p>
              <div className="flex flex-wrap gap-2">
                <Link className={LINK} href={`/${locale}/search`}>
                  {t('card.wristbands.link')}
                </Link>
                {can('requestMediaReinstatement') ? (
                  <Link
                    className={LINK}
                    href={`/${locale}/search`}
                    title={t('card.blacklist.text')}
                  >
                    {t('card.blacklist.link')}
                  </Link>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ) : null}
        {can('listEventSaleReversalRequests') ? (
          <Card>
            <CardHeader>
              <CardTitle>{t('card.reversals')}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-3 text-sm text-ink2">{t('card.reversals.text')}</p>
              <Link className={LINK} href={`/${locale}/events/${eventId}/sale-reversal-requests`}>
                {t('card.reversals.link')}
              </Link>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </>
  );
}

function DevicesCard({ eventId }: { eventId: string }) {
  const t = useT(SUPERVISION_MESSAGES);
  const locale = useLocale();
  const q = useBoundedItems<Device>('listDevices', { event_id: eventId });
  const items = q.data?.items ?? [];
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('card.devices')}</CardTitle>
      </CardHeader>
      <CardContent>
        {q.error ? (
          <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data ? (
          <>
            <ul className="mb-2 space-y-1 text-sm text-ink">
              {STATUSES.map((s) => (
                <li key={s}>
                  {t(`status.${s}`)} : {items.filter((d) => d.status === s).length}
                </li>
              ))}
            </ul>
            <p className="mb-3 text-xs text-ink3">
              {t('card.devices.total', { count: items.length })}
              {q.data.capped ? ` · ${t('card.devices.capped')}` : ''}
            </p>
          </>
        ) : null}
        <Link className={LINK} href={`/${locale}/devices?eventId=${eventId}`}>
          {t('card.devices.link')}
        </Link>
      </CardContent>
    </Card>
  );
}

function BlockedCard({ eventId }: { eventId: string }) {
  const t = useT(SUPERVISION_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const q = useBoundedItems<unknown>('listEventBlockedVendors', { event_id: eventId });
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('card.blocked')}</CardTitle>
      </CardHeader>
      <CardContent>
        {q.error ? (
          <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data ? (
          <p className="mb-3 text-sm text-ink">
            {t('card.blocked.count')} :{' '}
            {formatBounded({ count: q.data.items.length, capped: q.data.capped }, tc)}
          </p>
        ) : null}
        <Link className={LINK} href={`/${locale}/supervision/blocked-vendors`}>
          {t('card.blocked.link')}
        </Link>
      </CardContent>
    </Card>
  );
}
