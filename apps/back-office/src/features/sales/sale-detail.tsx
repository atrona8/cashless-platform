'use client';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { KeyValueList } from '@/components/ui/key-value';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Loading } from '@/features/events/loading';
import { Uv } from '@/components/uv';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useLocale, useT } from '@/lib/i18n';
import { useEvent } from '@/features/events/use-event';
import { salesMessages } from './messages';
import { ShortId } from './short-id';
import { useVendorName } from './use-sale-filters';
import { ObjectLabel } from '@/components/object-label';
import { SaleCancellation } from './sale-cancellation';
import { PaymentCard } from './payment-card';

type Line = Ok<'getSale'>['lines'][number];

export function SaleDetail({ transactionId }: { transactionId: string }) {
  return (
    <RequireOperation op="getSale">
      <SaleDetailBody transactionId={transactionId} />
    </RequireOperation>
  );
}

function SaleDetailBody({ transactionId }: { transactionId: string }) {
  const t = useT(salesMessages);
  const locale = useLocale();
  const q = useQuery({
    queryKey: ['sale', transactionId],
    queryFn: () => bffGet<Ok<'getSale'>>('getSale', { transaction_id: transactionId }),
  });
  const event = useEvent(q.data?.event_id);
  const vendorName = useVendorName(q.data?.merchant_id, q.data?.vendor_id);
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const s = q.data;
  if (!s) return <Loading />;
  const timeZone = event.data?.timezone;
  const label = (l: Line) => (locale === 'en' ? l.label_en : l.label_fr);

  return (
    <>
      <PageHeader
        back={{
          href: `/${locale}/sales?eventId=${encodeURIComponent(s.event_id)}`,
          label: t('detail.back'),
        }}
        title={t('detail.title')}
        subtitle={s.transaction_id}
        actions={
          <Badge tone={s.status === 'REVERSED' ? 'danger' : 'ok'}>{t(`status.${s.status}`)}</Badge>
        }
      />
      <Card className="mb-6">
        <CardContent>
          <p className="mb-4 font-figures text-2xl/8 font-semibold text-ink">
            <Uv minor={s.amount} />
          </p>
          <KeyValueList
            items={[
              {
                label: t('col.date'),
                value: <DateTime iso={s.occurred_at} timeZone={timeZone} />,
              },
              { label: t('col.channel'), value: t(`channel.${s.channel}`) },
              { label: t('detail.source'), value: t(`source.${s.source}`) },
              {
                label: t('col.device'),
                value: s.device_id ? (
                  <ObjectLabel type="device" id={s.device_id} />
                ) : (
                  <ShortId id={s.device_id} />
                ),
              },
              {
                label: t('col.vendor'),
                value:
                  s.vendor_id && vendorName ? (
                    <span title={s.vendor_id}>{`${vendorName} · ${s.vendor_id.slice(0, 8)}`}</span>
                  ) : (
                    <ShortId id={s.vendor_id} />
                  ),
              },
              { label: t('col.pos'), value: <ShortId id={s.pos_id} /> },
              {
                label: t('col.merchant'),
                value: s.merchant_id ? (
                  <ObjectLabel type="merchant" id={s.merchant_id} />
                ) : (
                  <ShortId id={s.merchant_id} />
                ),
              },
              {
                label: t('detail.event'),
                value: <ObjectLabel type="event" id={s.event_id} name={event.data?.name} />,
              },
            ]}
          />
          {s.reversal_transaction_id ? (
            <p className="mt-4 text-sm text-red">
              {t('detail.reversal', { id: s.reversal_transaction_id.slice(0, 8) })}
            </p>
          ) : null}
        </CardContent>
      </Card>
      <PaymentCard transactionId={s.transaction_id} timeZone={timeZone} />
      {s.status === 'VALID' ? <SaleCancellation transactionId={s.transaction_id} /> : null}
      <Card>
        <CardHeader>
          <CardTitle>{t('detail.lines')}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable<Line>
            emptyText={t('detail.noLines')}
            rows={s.lines}
            rowKey={(l) => String(l.line_no)}
            columns={[
              { key: 'label', header: t('line.label'), cell: label },
              { key: 'qty', header: t('line.quantity'), cell: (l) => l.quantity },
              { key: 'unit', header: t('line.unit'), cell: (l) => <Uv minor={l.unit_price} /> },
              { key: 'total', header: t('line.total'), cell: (l) => <Uv minor={l.line_total} /> },
            ]}
          />
        </CardContent>
      </Card>
    </>
  );
}
