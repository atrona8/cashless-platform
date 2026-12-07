'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { ObjectLabel } from '@/components/object-label';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import type { components } from '@cashless/contracts';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useLocale, useT } from '@/lib/i18n';
import { financeMessages } from './messages';
import { FinanceTable } from './finance-table';
import type { FinanceEvent } from './use-finance-event';

export type CashSession = components['schemas']['CashSession'];

export function CashTab({ event }: { event: FinanceEvent }) {
  const t = useT(financeMessages);
  const locale = useLocale();
  const [status, setStatus] = useState<'' | 'OPEN' | 'CLOSED'>('');
  const list = useCursorList<CashSession>('listCashSessions', {
    event_id: event.event_id,
    status: status || undefined,
  });
  const none = t('cash.none');
  const amount = (v: number | null | undefined) =>
    v === null || v === undefined ? none : <Money minor={v} currency={event.currency} />;

  return (
    <section className="space-y-4">
      <label className="block space-y-1 text-sm font-medium text-ink">
        <span>{t('cash.status')}</span>
        <select
          className="block h-9 rounded-r border border-line2 bg-surface px-3 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value as '' | 'OPEN' | 'CLOSED')}
        >
          <option value="">{t('cash.status.all')}</option>
          <option value="OPEN">{t('cash.status.OPEN')}</option>
          <option value="CLOSED">{t('cash.status.CLOSED')}</option>
        </select>
      </label>
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.error ? null : (
        <Card>
          <CardHeader>
            <CardTitle>{t('cash.title')}</CardTitle>
          </CardHeader>
          <FinanceTable<CashSession>
            columns={[
              {
                key: 'opened',
                header: t('cash.opened'),
                cell: (s) => <DateTime iso={s.opened_at} timeZone={event.timezone} />,
              },
              {
                key: 'status',
                header: t('cash.status'),
                cell: (s) => (
                  <Badge tone={s.status === 'OPEN' ? 'warn' : 'neutral'}>
                    {t(`cash.status.${s.status}`)}
                  </Badge>
                ),
              },
              {
                key: 'device',
                header: t('cash.device'),
                cell: (s) => (s.device_id ? <ObjectLabel type="device" id={s.device_id} /> : none),
              },
              {
                key: 'counted',
                align: 'right',
                header: t('cash.counted'),
                cell: (s) => amount(s.counted_amount),
              },
              {
                key: 'expected',
                align: 'right',
                header: t('cash.expected'),
                cell: (s) => amount(s.expected_amount),
              },
              {
                key: 'difference',
                align: 'right',
                header: t('cash.difference'),
                cell: (s) =>
                  s.difference === null || s.difference === undefined ? (
                    none
                  ) : s.difference !== 0 ? (
                    <Badge tone="danger">
                      <Money minor={s.difference} currency={event.currency} />
                    </Badge>
                  ) : (
                    <Money minor={0} currency={event.currency} />
                  ),
              },
              {
                key: 'anomaly',
                header: t('cash.anomaly'),
                cell: (s) =>
                  s.cash_diff_anomaly_id ? (
                    <Link
                      className="text-ink underline"
                      href={`/${locale}/anomalies?eventId=${event.event_id}`}
                    >
                      {t('cash.anomalyLink')}
                    </Link>
                  ) : (
                    none
                  ),
              },
              {
                key: 'open',
                header: '',
                cell: (s) => (
                  <Link
                    className="text-ink underline"
                    href={`/${locale}/finance/${event.event_id}/cash/${s.cash_session_id}`}
                  >
                    {t('cash.open')}
                  </Link>
                ),
              },
            ]}
            rows={list.items}
            emptyText={list.loading ? '…' : t('cash.empty')}
            rowKey={(s) => s.cash_session_id}
          />
        </Card>
      )}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
    </section>
  );
}
