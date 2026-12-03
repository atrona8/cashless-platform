'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AccessDenied } from '@/components/access-denied';
import { PageHeader } from '@/components/page-header';
import { cn } from '@/lib/cn';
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
      <nav aria-label={t('tabs.label')} className="mb-6 flex gap-2 border-b border-slate-200">
        {allowed.map((x) => (
          <Link
            key={x.key}
            href={`/${locale}/search?tab=${x.key}`}
            aria-current={x.key === active ? 'page' : undefined}
            className={cn(
              'px-3 py-2 text-sm font-medium',
              x.key === active
                ? 'border-b-2 border-blue-600 text-blue-700'
                : 'text-slate-600 hover:text-slate-900',
            )}
          >
            {t(`tab.${x.key}`)}
          </Link>
        ))}
      </nav>
      {active === 'media' ? <MediaSearch /> : null}
      {active === 'wallet' ? <WalletSearch initialWalletId={walletId} /> : null}
      {active === 'customer' ? <CustomerSearch /> : null}
    </>
  );
}
