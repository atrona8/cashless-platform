'use client';
import { useState } from 'react';
import type { components } from '@cashless/contracts';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { PayoutsTab } from '@/features/finance/payouts-tab';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { payoutsMessages } from './messages';

type EventRow = components['schemas']['Event'];

export function OperatorPayouts() {
  return (
    <RequireOperation op="listPayouts">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(payoutsMessages);
  const { operatorId } = useStaff();
  const list = useCursorList<EventRow>('listEvents', { operator_id: operatorId });
  const [picked, setPicked] = useState('');
  const event = list.items.find((e) => e.event_id === picked);

  return (
    <div>
      <PageHeader title={t('operator.title')} />
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.error ? null : (
        <label className="mb-4 block max-w-sm space-y-1 text-sm font-medium text-ink">
          <span>{t('operator.event')}</span>
          <select
            className="block h-9 w-full rounded-r border border-line2 bg-surface px-3 text-sm"
            value={picked}
            onChange={(e) => setPicked(e.target.value)}
          >
            <option value="">—</option>
            {list.items.map((e) => (
              <option key={e.event_id} value={e.event_id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {!list.loading && !list.error && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{t('operator.empty')}</p>
      ) : null}
      {event ? (
        <PayoutsTab key={event.event_id} event={event} />
      ) : list.items.length > 0 ? (
        <p className="text-sm text-ink2">{t('operator.pick')}</p>
      ) : null}
    </div>
  );
}
