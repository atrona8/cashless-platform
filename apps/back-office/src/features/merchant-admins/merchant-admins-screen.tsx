'use client';
// MCH-08 : administrateurs du commerçant (nom affiché et date d'attribution), en lecture seule.
import { Banner } from '@/components/ui/banner';
import { Card } from '@/components/ui/card';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { useMerchantId } from '@/features/merchant-space/use-merchant-space';
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { Ok } from '@/lib/api/types';
import { formatDate } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { MERCHANT_ADMINS_MESSAGES } from './messages';

type MerchantAdmin = Ok<'listMerchantAdmins'>['data'][number];

export function MerchantAdminsScreen() {
  return (
    <RequireOperation op="listMerchantAdmins">
      <Screen />
    </RequireOperation>
  );
}

function Screen() {
  const t = useT(MERCHANT_ADMINS_MESSAGES);
  const merchantId = useMerchantId();
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      {merchantId ? (
        <Admins merchantId={merchantId} />
      ) : (
        <Banner tone="info">{t('noMerchant')}</Banner>
      )}
    </>
  );
}

function Admins({ merchantId }: { merchantId: string }) {
  const t = useT(MERCHANT_ADMINS_MESSAGES);
  const locale = useLocale();
  const list = useCursorList<MerchantAdmin>('listMerchantAdmins', { merchant_id: merchantId });
  if (list.error) return <ErrorBanner error={list.error} onRetry={list.reload} />;
  if (!list.loading && list.items.length === 0) return <Banner tone="info">{t('empty')}</Banner>;
  return (
    <>
      <Card>
        <Table>
          <THead>
            <TR>
              <TH>{t('col.name')}</TH>
              <TH>{t('col.granted')}</TH>
            </TR>
          </THead>
          <TBody>
            {list.items.map((a, i) => (
              <TR key={`${a.display_name}|${a.granted_at}|${i}`}>
                <TD>{a.display_name}</TD>
                <TD>{formatDate(a.granted_at, undefined, locale)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
    </>
  );
}
