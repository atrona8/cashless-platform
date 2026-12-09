'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { components } from '@cashless/contracts';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { Tabs } from '@/components/ui/tabs';
import { useOptionsFrom } from '@/components/ui/use-options';
import { BalancesTab } from '@/features/finance/balances-tab';
import { ReconciliationTab } from '@/features/finance/reconciliation-tab';
import { useFinanceEvent } from '@/features/finance/use-finance-event';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { reconciliationMessages } from './messages';

type EventRow = components['schemas']['Event'];

const TABS = [
  { key: 'reconciliation', op: 'getLedgerReconciliation' },
  { key: 'balances', op: 'getEventRemainingBalances' },
] as const;

const toOption = (e: EventRow): ComboboxOption => ({
  value: e.event_id,
  label: `${e.name} · ${e.event_id.slice(0, 8)}`,
});

/** OPE-16 (prestataire) et ORG-22 (organisateur, `?event=`) : l'API ne rend que les événements permis. */
export function ReconciliationPage() {
  return (
    <RequireOperation op="getLedgerReconciliation">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(reconciliationMessages);
  const { operatorId, can } = useStaff();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const eventId = search.get('event') ?? '';
  const list = useCursorList<EventRow>('listEvents', { operator_id: operatorId }, { limit: 100 });
  const options = useOptionsFrom(list.items, toOption);

  const allowed = TABS.filter((tab) => can(tab.op));
  const requested = allowed.find((tab) => tab.key === search.get('tab'));
  const current = (requested ?? allowed[0])?.key ?? 'reconciliation';

  return (
    <div>
      <PageHeader title={t('title')} />
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      <div className="mb-4 max-w-sm">
        <Combobox
          id="reconciliation-event"
          label={t('event')}
          options={options}
          value={options.some((o) => o.value === eventId) ? eventId : null}
          onChange={(v) =>
            router.replace(v ? `${pathname}?event=${encodeURIComponent(v)}` : pathname)
          }
          loading={list.loading}
          error={list.error ? t('event.empty') : null}
          emptyText={t('event.empty')}
        />
        <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      </div>
      {eventId ? (
        <EventSections eventId={eventId} current={current} allowed={allowed.map((x) => x.key)} />
      ) : (
        <p className="text-sm text-ink2">{t('event.pick')}</p>
      )}
    </div>
  );
}

function EventSections({
  eventId,
  current,
  allowed,
}: {
  eventId: string;
  current: string;
  allowed: readonly string[];
}) {
  const t = useT(reconciliationMessages);
  const pathname = usePathname();
  const event = useFinanceEvent(eventId);
  const ev = event.data;
  const href = (tab: string) => `${pathname}?event=${encodeURIComponent(eventId)}&tab=${tab}`;
  return (
    <>
      {ev ? <h2 className="mb-3 text-base font-semibold text-ink">{ev.name}</h2> : null}
      {event.error ? (
        <ErrorBanner error={event.error} onRetry={() => void event.refetch()} />
      ) : ev ? (
        <>
          <div className="mb-6">
            <Tabs
              label={t('tabs.label')}
              current={current}
              items={allowed.map((key) => ({
                key,
                label: t(`tab.${key}`),
                href: href(key),
              }))}
            />
          </div>
          {current === 'balances' ? (
            <BalancesTab key={ev.event_id} event={ev} />
          ) : (
            <ReconciliationTab key={ev.event_id} event={ev} />
          )}
        </>
      ) : (
        <p className="text-sm text-ink2">{t('event.loading')}</p>
      )}
    </>
  );
}
