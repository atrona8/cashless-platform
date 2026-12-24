'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Banner } from '@/components/ui/banner';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyFigures } from '@/components/ui/key-figures';
import { EmptyState } from '@/components/empty-state';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { financeMessages } from './messages';
import { OtherPaymentGaps } from './other-payment-gaps';
import { StatementImport, type ImportResult } from './statement-import';
import { StatementLines } from './statement-lines';
import type { FinanceEvent } from './use-finance-event';

/** Montants et écarts rendus par l'API, sans recalcul ; import du relevé et rattachement. */
export function ReconciliationTab({ event }: { event: FinanceEvent }) {
  const t = useT(financeMessages);
  const q = useQuery({
    queryKey: ['getLedgerReconciliation', event.ledger_id],
    queryFn: () =>
      bffGet<Ok<'getLedgerReconciliation'>>('getLedgerReconciliation', {
        ledger_id: event.ledger_id,
      }),
  });
  const [imported, setImported] = useState<ImportResult | null>(null);
  const none = t('cash.none');
  const accounts = q.data?.data ?? [];
  return (
    <section className="space-y-4">
      <p className="text-sm text-ink2">{t('reconciliation.help')}</p>
      <StatementImport event={event} accounts={accounts} onImported={setImported} />
      {imported ? (
        <Banner tone="info">
          <p>
            {t('import.result', {
              created: imported.lines_created,
              matched: imported.lines_matched,
              existing: imported.lines_existing,
            })}
          </p>
          <p className="text-xs">{t('import.result.existingHelp')}</p>
        </Banner>
      ) : null}
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.data && q.data.data.length === 0 ? <EmptyState text={t('reconciliation.empty')} /> : null}
      {q.data?.data.map((a) => (
        <Card key={a.account_id}>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>{t('reconciliation.account', { id: a.account_id.slice(0, 8) })}</CardTitle>
            <Badge tone={a.reconciled ? 'ok' : 'danger'}>
              {a.reconciled ? t('reconciliation.ok') : t('reconciliation.ko')}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <KeyFigures
              items={[
                {
                  label: t('reconciliation.statementBalance'),
                  value:
                    a.statement_balance === null || a.statement_balance === undefined ? (
                      none
                    ) : (
                      <Money minor={a.statement_balance} currency={a.currency} figures />
                    ),
                },
                {
                  label: t('reconciliation.ledgerBalance'),
                  value: <Money minor={a.ledger_balance} currency={a.currency} figures />,
                },
              ]}
            />
            <dl className="grid max-w-xl grid-cols-2 gap-x-6 gap-y-1 text-sm">
              <dt className="text-ink2">{t('reconciliation.lines')}</dt>
              <dd className="tabular-nums">{a.lines_total}</dd>
              <dt className="text-ink2">{t('reconciliation.unmatched')}</dt>
              <dd className="tabular-nums">{a.lines_unmatched}</dd>
              <dt className="text-ink2">{t('reconciliation.statementDate')}</dt>
              <dd>{a.statement_date ?? none}</dd>
            </dl>
          </CardContent>
        </Card>
      ))}
      <StatementLines event={event} accounts={accounts} />
      <OtherPaymentGaps event={event} />
    </section>
  );
}
