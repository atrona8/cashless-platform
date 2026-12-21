'use client';
// MCH-01 : tableau de bord d'un événement pour le commerçant. Chiffres indicatifs, calculés sur les ventes lues
// (au plus 500) ; le relevé porte les totaux exacts.
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { HourlyBars } from '@/components/hourly-bars';
import { Banner } from '@/components/ui/banner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyFigures } from '@/components/ui/key-figures';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { ShortId } from '@/features/sales/short-id';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { MAX_PAGES, PAGE, useBoundedItems } from '@/lib/api/bounded-count';
import type { Ok } from '@/lib/api/types';
import { hourlyBuckets } from '@/lib/hourly';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { EventStatusBadge } from './event-status';
import { MERCHANT_SPACE_MESSAGES } from './messages';
import { useMerchantEvents, useMerchantId, type MerchantEventRow } from './use-merchant-space';

type SaleRow = Ok<'listEventSales'>['data'][number];
type PointOfSale = Ok<'listPointsOfSale'>['data'][number];

const LINK = 'font-medium text-ink underline focus-visible:outline-2 focus-visible:outline-ink';

export function MerchantDashboard({ eventId }: { eventId: string }) {
  return (
    <RequireOperation op="listEventSales">
      <Screen eventId={eventId} />
    </RequireOperation>
  );
}

function Screen({ eventId }: { eventId: string }) {
  const t = useT(MERCHANT_SPACE_MESSAGES);
  const merchantId = useMerchantId();
  if (!merchantId) {
    return (
      <>
        <PageHeader title={t('dashboard.title')} />
        <Banner tone="info">{t('dashboard.noMerchant')}</Banner>
      </>
    );
  }
  return <Loaded eventId={eventId} merchantId={merchantId} />;
}

function Loaded({ eventId, merchantId }: { eventId: string; merchantId: string }) {
  const t = useT(MERCHANT_SPACE_MESSAGES);
  const locale = useLocale();
  const events = useMerchantEvents(merchantId);
  const ev = events.items.find((e) => e.event_id === eventId);
  // `merchant_id` : les ventes du commerçant seulement, même si l'API en renvoyait davantage.
  const sales = useBoundedItems<SaleRow>('listEventSales', {
    event_id: eventId,
    merchant_id: merchantId,
  });
  const notFound = sales.error instanceof ApiFailure && sales.error.status === 404;
  return (
    <>
      <PageHeader
        title={ev ? `${t('dashboard.title')} · ${ev.name}` : t('dashboard.title')}
        back={{ href: `/${locale}/merchant`, label: t('dashboard.back') }}
        actions={
          <>
            <Link className={LINK} href={`/${locale}/events/${eventId}/charts`}>
              {t('dashboard.link.charts')}
            </Link>
            <Link className={LINK} href={`/${locale}/sales?eventId=${eventId}`}>
              {t('dashboard.link.sales')}
            </Link>
            <Link className={LINK} href={`/${locale}/merchant/events/${eventId}/statement`}>
              {t('dashboard.link.statement')}
            </Link>
          </>
        }
      />
      {ev ? <EventStatusBadge status={ev.status} /> : null}
      {notFound ? (
        <Banner tone="info">{t('dashboard.notFound')}</Banner>
      ) : sales.error ? (
        <ErrorBanner error={sales.error} onRetry={() => void sales.refetch()} />
      ) : sales.data ? (
        <Figures ev={ev} sales={sales.data} />
      ) : (
        <p className="text-sm text-ink2">…</p>
      )}
    </>
  );
}

function Figures({
  ev,
  sales,
}: {
  ev: MerchantEventRow | undefined;
  sales: { items: SaleRow[]; capped: boolean };
}) {
  const t = useT(MERCHANT_SPACE_MESSAGES);
  const items = sales.items;
  const valid = items.filter((s) => s.status === 'VALID');
  const reversed = items.length - valid.length;
  const currency = items[0]?.currency ?? 'XOF';
  const total = valid.reduce((n, s) => n + s.amount, 0);
  const tz = ev?.timezone ?? undefined;
  return (
    <div className="space-y-4">
      <Banner tone="info">{t('dashboard.indicative')}</Banner>
      {sales.capped ? (
        <Banner tone="warn">{t('dashboard.capped', { count: MAX_PAGES * PAGE })}</Banner>
      ) : null}
      <KeyFigures
        items={[
          {
            label: t('dashboard.figure.total'),
            value: <Money minor={total} currency={currency} figures />,
          },
          { label: t('dashboard.figure.count'), value: String(valid.length) },
          { label: t('dashboard.figure.reversed'), value: String(reversed) },
        ]}
      />
      {items.length === 0 ? <p className="text-sm text-ink2">{t('dashboard.empty')}</p> : null}
      {items.length > 0 ? (
        <>
          <PosCard ev={ev} valid={valid} currency={currency} />
          <Card>
            <CardContent>
              <HourlyBars
                buckets={hourlyBuckets(items, tz)}
                capped={sales.capped ?? false}
                timeZoneKnown={Boolean(tz)}
                title={t('dashboard.byHour')}
              />
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}

function PosCard({
  ev,
  valid,
  currency,
}: {
  ev: MerchantEventRow | undefined;
  valid: SaleRow[];
  currency: string;
}) {
  const t = useT(MERCHANT_SPACE_MESSAGES);
  const { can, operatorId } = useStaff();
  // Noms des points de vente : seulement avec le droit, et en un seul appel (la participation est connue).
  const names = useQuery({
    queryKey: ['merchant-pos-names', operatorId, ev?.participation_id],
    queryFn: () =>
      bffGet<{ data: PointOfSale[] }>('listPointsOfSale', {
        operator_id: operatorId,
        participation_id: ev?.participation_id,
        limit: PAGE,
      }),
    enabled: Boolean(ev) && operatorId !== '' && can('listPointsOfSale'),
    staleTime: 60_000,
  });
  const nameOf = new Map((names.data?.data ?? []).map((p) => [p.pos_id, p.name]));
  const rows = new Map<string, { posId: string | null; count: number; amount: number }>();
  for (const s of valid) {
    const key = s.pos_id ?? '';
    const row = rows.get(key) ?? { posId: s.pos_id, count: 0, amount: 0 };
    row.count += 1;
    row.amount += s.amount;
    rows.set(key, row);
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('dashboard.byPos')}</CardTitle>
      </CardHeader>
      <Table>
        <THead>
          <TR>
            <TH>{t('dashboard.col.pos')}</TH>
            <TH className="text-right">{t('dashboard.col.count')}</TH>
            <TH className="text-right">{t('dashboard.col.amount')}</TH>
          </TR>
        </THead>
        <TBody>
          {[...rows.values()].map((r) => (
            <TR key={r.posId ?? 'none'}>
              <TD>
                {r.posId === null ? (
                  t('dashboard.noPos')
                ) : nameOf.get(r.posId) ? (
                  <span title={r.posId}>{nameOf.get(r.posId)}</span>
                ) : (
                  <ShortId id={r.posId} />
                )}
              </TD>
              <TD className="text-right tabular-nums">{r.count}</TD>
              <TD className="text-right">
                <Money minor={r.amount} currency={currency} />
              </TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Card>
  );
}
