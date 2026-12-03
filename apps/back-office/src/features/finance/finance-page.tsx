'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AccessDenied } from '@/components/access-denied';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { BalancesTab } from './balances-tab';
import { CashTab } from './cash-tab';
import { ExportTab } from './export-tab';
import { financeMessages } from './messages';
import { PayoutsTab } from './payouts-tab';
import { ReconciliationTab } from './reconciliation-tab';
import { StatementTab } from './statement-tab';
import { FINANCE_TABS, type FinanceTab } from './tabs';
import { useFinanceEvent, type FinanceEvent } from './use-finance-event';

function renderTab(tab: FinanceTab, event: FinanceEvent) {
  switch (tab) {
    case 'statement':
      return <StatementTab event={event} />;
    case 'balances':
      return <BalancesTab event={event} />;
    case 'cash':
      return <CashTab event={event} />;
    case 'payouts':
      return <PayoutsTab event={event} />;
    case 'reconciliation':
      return <ReconciliationTab event={event} />;
    case 'export':
      return <ExportTab event={event} />;
  }
}

export function FinancePage({ eventId }: { eventId: string }) {
  const t = useT(financeMessages);
  const locale = useLocale();
  const { can } = useStaff();
  const requested = useSearchParams().get('tab');
  const event = useFinanceEvent(eventId);

  // Confort d'affichage : un onglet sans droit n'apparaît pas ; l'API juge (NFR-002).
  const allowed = FINANCE_TABS.filter((tab) => tab.ops.some((op) => can(op)));
  if (allowed.length === 0) return <AccessDenied />;
  const requestedTab = FINANCE_TABS.find((tab) => tab.key === requested);
  const forbiddenTab = requestedTab !== undefined && !allowed.includes(requestedTab);
  const current = requestedTab && !forbiddenTab ? requestedTab.key : allowed[0]!.key;
  const ev = event.data;

  return (
    <div>
      <PageHeader
        title={ev ? `${t('title')} — ${ev.name}` : t('title')}
        subtitle={
          ev
            ? t('event.meta', {
                status: t(`status.${ev.status}`),
                currency: ev.currency,
                timezone: ev.timezone,
              })
            : undefined
        }
      />
      <p className="mb-4 text-sm text-slate-600">{t('readonly')}</p>
      <nav
        aria-label={t('tabs.label')}
        className="mb-6 flex flex-wrap gap-2 border-b border-slate-200"
      >
        {allowed.map((tab) => (
          <Link
            key={tab.key}
            href={`/${locale}/finance/${eventId}?tab=${tab.key}`}
            aria-current={!forbiddenTab && tab.key === current ? 'page' : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${
              !forbiddenTab && tab.key === current
                ? 'border-blue-600 font-medium text-blue-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {t(`tab.${tab.key}`)}
          </Link>
        ))}
      </nav>
      {forbiddenTab ? (
        <AccessDenied />
      ) : event.error ? (
        <ErrorBanner error={event.error} onRetry={() => void event.refetch()} />
      ) : ev ? (
        renderTab(current, ev)
      ) : (
        <p className="text-sm text-slate-600">{t('event.loading')}</p>
      )}
    </div>
  );
}
