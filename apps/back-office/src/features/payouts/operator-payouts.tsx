'use client';
import { useState } from 'react';
import type { components } from '@cashless/contracts';
import { Combobox } from '@/components/ui/combobox';
import { useOptionsFrom } from '@/components/ui/use-options';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { PayoutsTab } from '@/features/finance/payouts-tab';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { OperatorPayoutJustifications } from './justification-panel';
import { payoutsMessages } from './messages';

type EventRow = components['schemas']['Event'];

const eventOption = (e: EventRow) => ({ value: e.event_id, label: e.name });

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
  const eventOptions = useOptionsFrom(list.items, eventOption);
  const event = list.items.find((e) => e.event_id === picked);

  return (
    <div>
      <PageHeader title={t('operator.title')} />
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.error ? null : (
        <div className="mb-4 max-w-sm">
          <Combobox
            id="operator-payouts-event"
            label={t('operator.event')}
            options={eventOptions}
            value={picked || null}
            onChange={(v) => setPicked(v ?? '')}
            loading={list.loading}
            emptyText={t('combo.empty')}
          />
        </div>
      )}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {!list.loading && !list.error && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{t('operator.empty')}</p>
      ) : null}
      {event ? (
        <>
          <PayoutsTab key={event.event_id} event={event} />
          <OperatorPayoutJustifications key={`j-${event.event_id}`} ledgerId={event.ledger_id} />
        </>
      ) : list.items.length > 0 ? (
        <p className="text-sm text-ink2">{t('operator.pick')}</p>
      ) : null}
    </div>
  );
}
