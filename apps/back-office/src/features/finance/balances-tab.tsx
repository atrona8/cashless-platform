'use client';
import { useQuery } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { Uv } from '@/components/uv';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { CsvDownloadButton } from './csv-download';
import { financeMessages } from './messages';
import type { FinanceEvent } from './use-finance-event';

export function BalancesTab({ event }: { event: FinanceEvent }) {
  const t = useT(financeMessages);
  const { operatorId } = useStaff();
  const params = { operator_id: operatorId, event_id: event.event_id };
  const q = useQuery({
    queryKey: ['getEventRemainingBalances', params],
    queryFn: () => bffGet<Ok<'getEventRemainingBalances'>>('getEventRemainingBalances', params),
  });
  const b = q.data;
  return (
    <section className="space-y-4">
      <CsvDownloadButton
        op="getEventRemainingBalances"
        params={{ ...params, format: 'csv' }}
        fallbackName="soldes-restants.csv"
      />
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {b ? (
        <dl className="grid max-w-xl grid-cols-2 gap-x-6 gap-y-2 text-sm">
          <dt>{t('balances.asOf')}</dt>
          <dd>
            <DateTime iso={b.as_of} timeZone={event.timezone} />
          </dd>
          <dt>{t('balances.wallets')}</dt>
          <dd className="tabular-nums">{b.wallet_count}</dd>
          <dt>{t('balances.paid')}</dt>
          <dd>
            <Uv minor={b.paid_total} />
          </dd>
          <dt>{t('balances.promo')}</dt>
          <dd>
            <Uv minor={b.promo_total} />
          </dd>
        </dl>
      ) : null}
    </section>
  );
}
