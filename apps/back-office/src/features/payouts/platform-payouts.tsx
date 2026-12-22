'use client';
// Versements vus par la plateforme : un prestataire, puis un de ses événements dont elle encaisse les fonds.
import { useState } from 'react';
import type { components } from '@cashless/contracts';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Combobox } from '@/components/ui/combobox';
import { useOptionsFrom } from '@/components/ui/use-options';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useT } from '@/lib/i18n';
import { StaffOperatorScope } from '@/lib/staff/staff-context';
import { payoutsMessages } from './messages';
import { PlatformModelPayouts } from './platform-model';

type Operator = components['schemas']['Operator'];
type EventRow = components['schemas']['Event'];

const operatorOption = (o: Operator) => ({ value: o.operator_id, label: o.legal_name });
const eventOption = (e: EventRow) => ({ value: e.event_id, label: e.name });

export function PlatformPayouts() {
  return (
    <RequireOperation op="validatePayout">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(payoutsMessages);
  const operators = useCursorList<Operator>('listOperators', {});
  const [operatorId, setOperatorId] = useState('');
  const options = useOptionsFrom(operators.items, operatorOption);
  return (
    <div>
      <PageHeader title={t('platform.title')} />
      {operators.error ? <ErrorBanner error={operators.error} onRetry={operators.reload} /> : null}
      <div className="mb-4 max-w-sm">
        <Combobox
          id="platform-payouts-operator"
          label={t('platform.operator')}
          options={options}
          value={operatorId || null}
          onChange={(v) => setOperatorId(v ?? '')}
          loading={operators.loading}
          emptyText={t('combo.empty')}
        />
      </div>
      <LoadMore
        hasMore={operators.hasMore}
        onLoadMore={operators.loadMore}
        loading={operators.loading}
      />
      {operatorId ? (
        // Les noms (commerçants, organisateurs) se lisent chez le prestataire choisi.
        <StaffOperatorScope key={operatorId} operatorId={operatorId}>
          <Events operatorId={operatorId} />
        </StaffOperatorScope>
      ) : (
        <p className="text-sm text-ink2">{t('platform.pick')}</p>
      )}
    </div>
  );
}

function Events({ operatorId }: { operatorId: string }) {
  const t = useT(payoutsMessages);
  const list = useCursorList<EventRow>('listEvents', { operator_id: operatorId });
  const events = list.items.filter((e) => e.funds_model === 'PLATFORM');
  const [picked, setPicked] = useState('');
  const options = useOptionsFrom(events, eventOption);
  const event = events.find((e) => e.event_id === picked);
  return (
    <>
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      <div className="mb-4 max-w-sm">
        <Combobox
          id="platform-payouts-event"
          label={t('platform.event')}
          options={options}
          value={picked || null}
          onChange={(v) => setPicked(v ?? '')}
          loading={list.loading}
          emptyText={t('platform.empty')}
        />
      </div>
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {event ? <PlatformModelPayouts key={event.event_id} event={event} /> : null}
    </>
  );
}
