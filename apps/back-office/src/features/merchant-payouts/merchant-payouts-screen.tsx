'use client';
// MCH-07 : versements dont le commerçant est bénéficiaire (montant, état, date, événement). Jamais de coordonnée
// bancaire : l'API ne la rend pas et l'écran n'en affiche aucune. Le filtre d'état porte sur les lignes chargées.
import { useState } from 'react';
import { PaymentMethodBadge } from '@/components/payment-method-badge';
import { Banner } from '@/components/ui/banner';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { useMerchantId } from '@/features/merchant-space/use-merchant-space';
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { Ok } from '@/lib/api/types';
import { formatDate } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { MERCHANT_PAYOUTS_MESSAGES } from './messages';

type MerchantPayout = Ok<'listMerchantPayouts'>['data'][number];

const PAYOUT_STATUSES = ['INITIATED', 'CONFIRMED', 'FAILED'] as const;
const TONE: Record<(typeof PAYOUT_STATUSES)[number], BadgeTone> = {
  INITIATED: 'warn',
  CONFIRMED: 'ok',
  FAILED: 'danger',
};
const SELECT =
  'h-9 rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2';

export function MerchantPayoutsScreen() {
  return (
    <RequireOperation op="listMerchantPayouts">
      <Screen />
    </RequireOperation>
  );
}

function Screen() {
  const t = useT(MERCHANT_PAYOUTS_MESSAGES);
  const merchantId = useMerchantId();
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      {merchantId ? (
        <Payouts merchantId={merchantId} />
      ) : (
        <Banner tone="info">{t('noMerchant')}</Banner>
      )}
    </>
  );
}

function Payouts({ merchantId }: { merchantId: string }) {
  const t = useT(MERCHANT_PAYOUTS_MESSAGES);
  const locale = useLocale();
  const [status, setStatus] = useState('');
  const list = useCursorList<MerchantPayout>('listMerchantPayouts', { merchant_id: merchantId });
  if (list.error) return <ErrorBanner error={list.error} onRetry={list.reload} />;
  if (!list.loading && list.items.length === 0) return <Banner tone="info">{t('empty')}</Banner>;
  const rows = status ? list.items.filter((p) => p.status === status) : list.items;
  return (
    <>
      <div className="mb-4">
        <Label htmlFor="payout-status">{t('filter.status')}</Label>
        <select
          id="payout-status"
          className={SELECT}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">{t('filter.all')}</option>
          {PAYOUT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`status.${s}`)}
            </option>
          ))}
        </select>
      </div>
      {rows.length === 0 ? (
        <Banner tone="info">{t('emptyFiltered')}</Banner>
      ) : (
        <Card>
          <Table>
            <THead>
              <TR>
                <TH>{t('col.event')}</TH>
                <TH className="text-right">{t('col.amount')}</TH>
                <TH>{t('col.status')}</TH>
                <TH>{t('col.method')}</TH>
                <TH>{t('col.date')}</TH>
                <TH>{t('col.confirmed')}</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((p) => (
                <TR key={p.payout_id}>
                  <TD>{p.event_name}</TD>
                  <TD className="text-right">
                    <Money minor={p.amount} currency={p.currency} />
                  </TD>
                  <TD>
                    <Badge tone={TONE[p.status]}>{t(`status.${p.status}`)}</Badge>
                  </TD>
                  <TD>
                    <PaymentMethodBadge kind={p.method} label={t(`method.${p.method}`)} />
                  </TD>
                  <TD>{formatDate(p.initiated_at, undefined, locale)}</TD>
                  <TD>
                    {p.confirmed_at
                      ? formatDate(p.confirmed_at, undefined, locale)
                      : t('notConfirmed')}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>
      )}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
    </>
  );
}
