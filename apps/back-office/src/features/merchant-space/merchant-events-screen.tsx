'use client';
// MCH-01 : « Mes événements » du commerçant, avec accès au tableau de bord, aux ventes et au relevé.
import Link from 'next/link';
import { Banner } from '@/components/ui/banner';
import { Card } from '@/components/ui/card';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { formatDate } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { EventStatusBadge } from './event-status';
import { MERCHANT_SPACE_MESSAGES } from './messages';
import { useMerchantEvents, useMerchantId } from './use-merchant-space';

const LINK = 'font-medium text-ink underline focus-visible:outline-2 focus-visible:outline-ink';

export function MerchantEventsScreen() {
  return (
    <RequireOperation op="listMerchantEvents">
      <Screen />
    </RequireOperation>
  );
}

function Screen() {
  const t = useT(MERCHANT_SPACE_MESSAGES);
  const merchantId = useMerchantId();
  return (
    <>
      <PageHeader title={t('events.title')} subtitle={t('events.subtitle')} />
      {merchantId ? (
        <EventsTable merchantId={merchantId} />
      ) : (
        <Banner tone="info">{t('events.noMerchant')}</Banner>
      )}
    </>
  );
}

function EventsTable({ merchantId }: { merchantId: string }) {
  const t = useT(MERCHANT_SPACE_MESSAGES);
  const locale = useLocale();
  const list = useMerchantEvents(merchantId);
  if (list.error) return <ErrorBanner error={list.error} onRetry={list.reload} />;
  if (!list.loading && list.items.length === 0) {
    return <Banner tone="info">{t('events.empty')}</Banner>;
  }
  return (
    <>
      <Card>
        <Table>
          <THead>
            <TR>
              <TH>{t('events.col.name')}</TH>
              <TH>{t('events.col.dates')}</TH>
              <TH>{t('events.col.status')}</TH>
              <TH>{t('events.col.actions')}</TH>
            </TR>
          </THead>
          <TBody>
            {list.items.map((e) => {
              const base = `/${locale}/merchant/events/${e.event_id}`;
              const tz = e.timezone ?? undefined;
              return (
                <TR key={e.event_id}>
                  <TD>{e.name}</TD>
                  <TD>
                    {e.starts_at && e.ends_at
                      ? t('events.dates', {
                          from: formatDate(e.starts_at, tz, locale),
                          to: formatDate(e.ends_at, tz, locale),
                        })
                      : t('events.dates.unknown')}
                  </TD>
                  <TD>
                    <EventStatusBadge status={e.status} />
                  </TD>
                  <TD>
                    <span className="flex flex-wrap gap-3">
                      <Link className={LINK} href={base}>
                        {t('events.link.dashboard')}
                      </Link>
                      <Link className={LINK} href={`/${locale}/events/${e.event_id}/charts`}>
                        {t('events.link.charts')}
                      </Link>
                      <Link className={LINK} href={`/${locale}/sales?eventId=${e.event_id}`}>
                        {t('events.link.sales')}
                      </Link>
                      <Link className={LINK} href={`${base}/statement`}>
                        {t('events.link.statement')}
                      </Link>
                    </span>
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      </Card>
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
    </>
  );
}
