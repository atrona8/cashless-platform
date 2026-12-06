'use client';
import { useSearchParams } from 'next/navigation';
import { AccessDenied } from '@/components/access-denied';
import { PageHeader } from '@/components/page-header';
import { Tabs } from '@/components/ui/tabs';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { OperationId } from '@/generated/operation-roles';
import { CustomerSearch } from './customer-search';
import { MediaSearch } from './media-search';
import { SEARCH_MESSAGES } from './messages';
import { WalletSearch } from './wallet-search';

type Tab = 'media' | 'wallet' | 'customer';
const TABS: ReadonlyArray<{ key: Tab; op: OperationId }> = [
  { key: 'media', op: 'searchMedia' },
  { key: 'wallet', op: 'getWalletOverview' },
  { key: 'customer', op: 'searchCustomerByPhone' },
];

/** Recherche : onglets `?tab=media|wallet|customer`, masqués selon `x-roles` (confort, l'API juge). */
export function SearchScreen() {
  const t = useT(SEARCH_MESSAGES);
  const locale = useLocale();
  const { can } = useStaff();
  const params = useSearchParams();
  const allowed = TABS.filter((x) => can(x.op));
  const first = allowed[0];
  if (!first) return <AccessDenied />;
  const asked = params?.get('tab');
  const active = (allowed.find((x) => x.key === asked) ?? first).key;
  const walletId = params?.get('walletId') ?? '';
  return (
    <>
      <PageHeader title={t('title')} />
      <div className="mb-6">
        <Tabs
          label={t('tabs.label')}
          current={active}
          items={allowed.map((x) => ({
            key: x.key,
            label: t(`tab.${x.key}`),
            href: `/${locale}/search?tab=${x.key}`,
          }))}
        />
      </div>
      {active === 'media' ? <MediaSearch /> : null}
      {active === 'wallet' ? <WalletSearch initialWalletId={walletId} /> : null}
      {active === 'customer' ? <CustomerSearch /> : null}
    </>
  );
}
