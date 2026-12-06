'use client';
import { useQuery } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyFigures } from '@/components/ui/key-figures';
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
        <Card>
          <CardHeader>
            <CardTitle>{t('balances.title')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <KeyFigures
              items={[
                { label: t('balances.wallets'), value: b.wallet_count },
                { label: t('balances.paid'), value: <Uv minor={b.paid_total} /> },
                { label: t('balances.promo'), value: <Uv minor={b.promo_total} /> },
              ]}
            />
            <p className="text-sm text-ink2">
              {t('balances.asOf')} : <DateTime iso={b.as_of} timeZone={event.timezone} />
            </p>
          </CardContent>
        </Card>
      ) : null}
    </section>
  );
}
