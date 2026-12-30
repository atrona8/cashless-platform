'use client';
// ADR-427, ADR-477 : pertes « Autre » en vigueur et demande d'annulation à deux (la perte entière).
import { useState } from 'react';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { formatMoney } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { FinanceTable } from './finance-table';
import { financeMessages } from './messages';
import { ReasonRequestDialog } from './reason-request-dialog';
import { RequestedBanner } from './requested-banner';
import type { FinanceEvent } from './use-finance-event';

type Loss = Ok<'listOtherPaymentLosses'>['data'][number];

/** États de l'événement où la base admet une annulation (SPEC §11.3) ; ailleurs elle répond `409`. */
const CANCELLABLE: ReadonlySet<string> = new Set(['LIVE', 'RECONCILING']);

export function OtherPaymentLosses({ event }: { event: FinanceEvent }) {
  const { can } = useStaff();
  if (!can('listOtherPaymentLosses')) return null;
  return <LossList event={event} />;
}

function LossList({ event }: { event: FinanceEvent }) {
  const t = useT(financeMessages);
  const locale = useLocale();
  const { can } = useStaff();
  const [cancelling, setCancelling] = useState<Loss | null>(null);
  const [requested, setRequested] = useState<string | null>(null);
  const list = useCursorList<Loss>('listOtherPaymentLosses', { ledger_id: event.ledger_id });
  // Ancien serveur sans cette lecture : l'écran reste celui d'avant.
  if (list.error instanceof ApiFailure && list.error.status === 404) return null;
  const money = (minor: number) => formatMoney(minor, event.currency, locale);
  const context = (l: Loss) =>
    `${t(`otherMethod.${l.other_method}`)}, ${money(l.amount)}, ${new Date(
      l.created_at,
    ).toLocaleString(locale, { timeZone: event.timezone })}`;
  const mayCancel = can('requestOtherPaymentLossCancellation');
  const open = CANCELLABLE.has(event.status);

  return (
    <section className="space-y-3">
      {requested ? <RequestedBanner approvalRequestId={requested} /> : null}
      {mayCancel && !open ? <p className="text-sm text-ink2">{t('losses.cancel.window')}</p> : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.error ? null : (
        <Card>
          <CardHeader>
            <CardTitle>{t('losses.title')}</CardTitle>
          </CardHeader>
          <FinanceTable<Loss>
            columns={[
              {
                key: 'date',
                header: t('losses.date'),
                cell: (l) => <DateTime iso={l.created_at} timeZone={event.timezone} />,
              },
              {
                key: 'method',
                header: t('otherLines.method'),
                cell: (l) => t(`otherMethod.${l.other_method}`),
              },
              {
                key: 'amount',
                align: 'right',
                header: t('gaps.amount'),
                cell: (l) => <Money minor={l.amount} currency={event.currency} />,
              },
              { key: 'kind', header: t('losses.kind'), cell: (l) => t(`losses.kind.${l.kind}`) },
              {
                key: 'purchases',
                header: t('losses.purchases'),
                cell: (l) => (
                  <ul>
                    {l.purchases.map((p) => (
                      <li key={p.other_payment_id} className="whitespace-nowrap">
                        {money(p.amount)} ·{' '}
                        <DateTime iso={p.created_at} timeZone={event.timezone} />
                      </li>
                    ))}
                  </ul>
                ),
              },
              { key: 'reason', header: t('losses.reason'), cell: (l) => l.reason },
              {
                key: 'action',
                header: t('lines.action'),
                cell: (l) =>
                  mayCancel && open ? (
                    <Button
                      type="button"
                      variant="secondary"
                      aria-label={`${t('losses.cancel.button')} (${context(l)})`}
                      onClick={() => {
                        setRequested(null);
                        setCancelling(l);
                      }}
                    >
                      {t('losses.cancel.button')}
                    </Button>
                  ) : null,
              },
            ]}
            rows={list.items}
            emptyText={list.loading ? '…' : t('losses.empty')}
            rowKey={(l) => l.loss_transaction_id}
          />
        </Card>
      )}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {cancelling ? (
        <ReasonRequestDialog
          title={t('losses.cancel.button')}
          errorPrefix="losses.err"
          summary={
            <>
              <p className="mb-2">{t('losses.cancel.help')}</p>
              <p>{context(cancelling)}</p>
              <p>
                {t('losses.purchases')} : {cancelling.purchases.length}
              </p>
            </>
          }
          send={(reason, idempotencyKey) =>
            bffPost<Ok<'requestOtherPaymentLossCancellation'>>(
              'requestOtherPaymentLossCancellation',
              { ledger_id: event.ledger_id, loss_transaction_id: cancelling.loss_transaction_id },
              { reason },
              { idempotencyKey },
            )
          }
          onClose={() => setCancelling(null)}
          onConflict={list.reload}
          onDone={(id) => {
            setCancelling(null);
            setRequested(id);
          }}
        />
      ) : null}
    </section>
  );
}
