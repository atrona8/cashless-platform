'use client';
import { useState } from 'react';
import type { components } from '@cashless/contracts';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useT } from '@/lib/i18n';
import { financeMessages } from './messages';
import type { FinanceEvent } from './use-finance-event';

type Entitlement = components['schemas']['PayoutEntitlement'];
type Payout = components['schemas']['Payout'];

/** Lecture seule : ni lot, ni confirmation, ni échec (C-005). */
export function PayoutsTab({ event }: { event: FinanceEvent }) {
  const t = useT(financeMessages);
  const [status, setStatus] = useState('');
  const ent = useCursorList<Entitlement>('listPayoutEntitlements', { ledger_id: event.ledger_id });
  const pay = useCursorList<Payout>('listPayouts', {
    ledger_id: event.ledger_id,
    status: status || undefined,
  });
  const money = (minor: number, currency: string) => <Money minor={minor} currency={currency} />;

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t('payouts.entitlements')}</h2>
        {ent.error ? <ErrorBanner error={ent.error} onRetry={ent.reload} /> : null}
        {ent.error ? null : (
          <DataTable<Entitlement>
            columns={[
              { key: 'party', header: t('payouts.party'), cell: (e) => e.party_id },
              { key: 'kind', header: t('payouts.kind'), cell: (e) => e.party_kind },
              {
                key: 'net',
                header: t('payouts.netClaim'),
                cell: (e) => money(e.net_claim, e.currency),
              },
              {
                key: 'pending',
                header: t('payouts.pending'),
                cell: (e) => money(e.pending_payouts, e.currency),
              },
              {
                key: 'avail',
                header: t('payouts.available'),
                cell: (e) => money(e.available, e.currency),
              },
            ]}
            rows={ent.items}
            emptyText={ent.loading ? '…' : t('payouts.entitlements.empty')}
            rowKey={(e) => `${e.party_kind}:${e.party_id}`}
          />
        )}
        <LoadMore hasMore={ent.hasMore} onLoadMore={ent.loadMore} loading={ent.loading} />
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t('payouts.list')}</h2>
        <label className="block space-y-1 text-sm font-medium">
          <span>{t('payouts.status')}</span>
          <select
            className="block h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">{t('payouts.status.all')}</option>
            {(['INITIATED', 'CONFIRMED', 'FAILED'] as const).map((s) => (
              <option key={s} value={s}>
                {t(`payouts.status.${s}`)}
              </option>
            ))}
          </select>
        </label>
        {pay.error ? <ErrorBanner error={pay.error} onRetry={pay.reload} /> : null}
        {pay.error ? null : (
          <DataTable<Payout>
            columns={[
              {
                key: 'date',
                header: t('payouts.date'),
                cell: (p) => <DateTime iso={p.initiated_at} timeZone={event.timezone} />,
              },
              { key: 'who', header: t('payouts.beneficiary'), cell: (p) => p.beneficiary_party_id },
              {
                key: 'amount',
                header: t('payouts.amount'),
                cell: (p) => money(p.amount, p.currency),
              },
              {
                key: 'method',
                header: t('payouts.method'),
                cell: (p) => t(`payouts.method.${p.method}`),
              },
              {
                key: 'status',
                header: t('payouts.status'),
                cell: (p) => t(`payouts.status.${p.status}`),
              },
              {
                key: 'ref',
                header: t('payouts.reference'),
                cell: (p) => p.external_reference ?? t('cash.none'),
              },
              {
                key: 'fail',
                header: t('payouts.failure'),
                cell: (p) => p.failure_reason ?? t('cash.none'),
              },
            ]}
            rows={pay.items}
            emptyText={pay.loading ? '…' : t('payouts.list.empty')}
            rowKey={(p) => p.payout_id}
          />
        )}
        <LoadMore hasMore={pay.hasMore} onLoadMore={pay.loadMore} loading={pay.loading} />
      </section>
    </div>
  );
}
