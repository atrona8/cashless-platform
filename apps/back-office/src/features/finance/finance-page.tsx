'use client';
import { useSearchParams } from 'next/navigation';
import { AccessDenied } from '@/components/access-denied';
import { ErrorBanner } from '@/components/error-banner';
import { PageHeader } from '@/components/page-header';
import { Banner } from '@/components/ui/banner';
import { Tabs } from '@/components/ui/tabs';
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
  const { can, roles } = useStaff();
  const requested = useSearchParams().get('tab');
  const event = useFinanceEvent(eventId);

  // Confort d'affichage : un onglet sans droit n'apparaît pas ; l'API juge (NFR-002).
  const allowed = FINANCE_TABS.filter((tab) => tab.ops.some((op) => can(op)));
  if (allowed.length === 0) return <AccessDenied />;
  const requestedTab = FINANCE_TABS.find((tab) => tab.key === requested);
  const forbiddenTab = requestedTab !== undefined && !allowed.includes(requestedTab);
  const current = requestedTab && !forbiddenTab ? requestedTab.key : allowed[0]!.key;
  const ev = event.data;
  // Grand livre tenu par la plateforme : ni l'organisateur ni le superviseur n'ont les versements (403).
  const noPayouts =
    ev?.funds_model === 'PLATFORM' && !roles.has('PLATFORM_ADMIN') && !roles.has('OPERATOR_ADMIN');

  return (
    <div>
      <PageHeader
        title={ev ? `${t('title')} — ${ev.name}` : t('title')}
        back={{ href: `/${locale}/events/${eventId}`, label: t('back') }}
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
      <Banner tone="info" className="mb-4">
        {t('readonly')}
      </Banner>
      <div className="mb-6">
        <Tabs
          label={t('tabs.label')}
          current={forbiddenTab ? '' : current}
          items={allowed
            .filter((tab) => !(noPayouts && tab.key === 'payouts'))
            .map((tab) => ({
              key: tab.key,
              label: t(`tab.${tab.key}`),
              href: `/${locale}/finance/${eventId}?tab=${tab.key}`,
            }))}
        />
      </div>
      {forbiddenTab ? (
        <AccessDenied />
      ) : event.error ? (
        <ErrorBanner error={event.error} onRetry={() => void event.refetch()} />
      ) : ev ? (
        renderTab(current, ev)
      ) : (
        <p className="text-sm text-ink2">{t('event.loading')}</p>
      )}
    </div>
  );
}
