'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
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
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const s = q.data;
  if (!s) return <Loading />;
  const timeZone = event.data?.timezone;
  const label = (l: Line) => (locale === 'en' ? l.label_en : l.label_fr);

  return (
    <>
      <PageHeader
        title={t('detail.title')}
        subtitle={s.transaction_id}
        actions={
          <Badge tone={s.status === 'REVERSED' ? 'danger' : 'ok'}>{t(`status.${s.status}`)}</Badge>
        }
      />
      <Link
        className="mb-4 inline-block text-sm text-blue-700 hover:underline"
        href={`/${locale}/sales?eventId=${encodeURIComponent(s.event_id)}`}
      >
        {t('detail.back')}
      </Link>
      <Card className="mb-6">
        <CardContent>
          <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
            <Item
              label={t('col.date')}
              value={<DateTime iso={s.occurred_at} timeZone={timeZone} />}
            />
            <Item label={t('col.amount')} value={<Uv minor={s.amount} />} />
            <Item label={t('col.channel')} value={t(`channel.${s.channel}`)} />
            <Item label={t('detail.source')} value={t(`source.${s.source}`)} />
            <Item label={t('col.device')} value={<ShortId id={s.device_id} />} />
            <Item label={t('col.vendor')} value={<ShortId id={s.vendor_id} />} />
            <Item label={t('col.pos')} value={<ShortId id={s.pos_id} />} />
            <Item label={t('col.merchant')} value={<ShortId id={s.merchant_id} />} />
            <Item
              label={t('detail.event')}
              value={event.data?.name ?? <ShortId id={s.event_id} />}
            />
          </dl>
          {s.reversal_transaction_id ? (
            <p className="mt-4 text-sm text-red-800">
              {t('detail.reversal', { id: s.reversal_transaction_id.slice(0, 8) })}
            </p>
          ) : null}
        </CardContent>
      </Card>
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

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-900">{value}</dd>
    </div>
  );
}
