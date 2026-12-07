'use client';
import { useState } from 'react';
import type { components } from '@cashless/contracts';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { ObjectLabel } from '@/components/object-label';
import { Money } from '@/components/money';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useT } from '@/lib/i18n';
import { financeMessages } from './messages';
import { FinanceTable } from './finance-table';
import type { FinanceEvent } from './use-finance-event';

type Entitlement = components['schemas']['PayoutEntitlement'];
type Payout = components['schemas']['Payout'];

const STATUS_TONE: Record<Payout['status'], BadgeTone> = {
  INITIATED: 'warn',
  CONFIRMED: 'ok',
  FAILED: 'danger',
};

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
        {ent.error ? <ErrorBanner error={ent.error} onRetry={ent.reload} /> : null}
        {ent.error ? null : (
          <Card>
            <CardHeader>
              <CardTitle>{t('payouts.entitlements')}</CardTitle>
            </CardHeader>
            <FinanceTable<Entitlement>
              columns={[
                {
                  key: 'party',
                  header: t('payouts.party'),
                  cell: (e) => <PartyLabel kind={e.party_kind} id={e.party_id} />,
                },
                { key: 'kind', header: t('payouts.kind'), cell: (e) => e.party_kind },
                {
                  key: 'net',
                  align: 'right',
                  header: t('payouts.netClaim'),
                  cell: (e) => money(e.net_claim, e.currency),
                },
                {
                  key: 'pending',
                  align: 'right',
                  header: t('payouts.pending'),
                  cell: (e) => money(e.pending_payouts, e.currency),
                },
                {
                  key: 'avail',
                  align: 'right',
                  header: t('payouts.available'),
                  cell: (e) => money(e.available, e.currency),
                },
              ]}
              rows={ent.items}
              emptyText={ent.loading ? '…' : t('payouts.entitlements.empty')}
              rowKey={(e) => `${e.party_kind}:${e.party_id}`}
            />
          </Card>
        )}
        <LoadMore hasMore={ent.hasMore} onLoadMore={ent.loadMore} loading={ent.loading} />
      </section>
      <section className="space-y-3">
        <label className="block space-y-1 text-sm font-medium text-ink">
          <span>{t('payouts.status')}</span>
          <select
            className="block h-9 rounded-r border border-line2 bg-surface px-3 text-sm"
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
          <Card>
            <CardHeader>
              <CardTitle>{t('payouts.list')}</CardTitle>
            </CardHeader>
            <FinanceTable<Payout>
              columns={[
                {
                  key: 'date',
                  header: t('payouts.date'),
                  cell: (p) => <DateTime iso={p.initiated_at} timeZone={event.timezone} />,
                },
                {
                  key: 'who',
                  header: t('payouts.beneficiary'),
                  cell: (p) => p.beneficiary_party_id,
                },
                {
                  key: 'amount',
                  align: 'right',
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
                  cell: (p) => (
                    <Badge tone={STATUS_TONE[p.status]}>{t(`payouts.status.${p.status}`)}</Badge>
                  ),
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
          </Card>
        )}
        <LoadMore hasMore={pay.hasMore} onLoadMore={pay.loadMore} loading={pay.loading} />
      </section>
    </div>
  );
}

function PartyLabel({ kind, id }: { kind: string; id: string }) {
  if (kind === 'ORGANIZER') return <ObjectLabel type="organizer" id={id} />;
  if (kind === 'OPERATOR') return <ObjectLabel type="operator" id={id} />;
  if (kind === 'MERCHANT') return <ObjectLabel type="merchant" id={id} />;
  return <>{id}</>;
}
