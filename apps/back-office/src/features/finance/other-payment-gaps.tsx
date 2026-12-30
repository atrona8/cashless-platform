'use client';
// ADR-351 : achats « Autre » sans ligne de relevé ; photo du reçu à la demande et demande de perte à deux.
// ADR-477 : le serveur dit la voie de perte de chaque achat (`loss_mode`) ; absent : perte simple.
import Link from 'next/link';
import { useState } from 'react';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { formatMoney } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { FinanceTable } from './finance-table';
import { GroupLossDialog } from './group-loss-dialog';
import { LossRequestPanel, type Gap } from './loss-request-panel';
import { financeMessages } from './messages';
import { OtherPaymentLosses } from './other-payment-losses';
import { ReceiptViewer } from './receipt-viewer';
import { RequestedBanner } from './requested-banner';
import type { FinanceEvent } from './use-finance-event';

export function OtherPaymentGaps({ event }: { event: FinanceEvent }) {
  const { can } = useStaff();
  // Monté seulement avec le droit : sans lui, aucune requête ne part (elle serait refusée en 403).
  if (!can('listOtherPaymentGaps')) return null;
  return (
    <>
      <GapList event={event} />
      <OtherPaymentLosses event={event} />
    </>
  );
}

function GapList({ event }: { event: FinanceEvent }) {
  const t = useT(financeMessages);
  const locale = useLocale();
  const { can } = useStaff();
  const [losing, setLosing] = useState<Gap | null>(null);
  const [grouping, setGrouping] = useState<Gap | null>(null);
  const [requested, setRequested] = useState<string | null>(null);
  const list = useCursorList<Gap>('listOtherPaymentGaps', { ledger_id: event.ledger_id });
  /** Ligne relue après un refus : le panneau ouvert montre le nombre et le montant à jour. */
  const fresh = (g: Gap) => list.items.find((x) => x.other_payment_id === g.other_payment_id) ?? g;
  const context = (g: Gap) =>
    `${t(`otherMethod.${g.other_method}`)}, ${formatMoney(g.amount, event.currency, locale)}, ${new Date(
      g.created_at,
    ).toLocaleString(locale, { timeZone: event.timezone })}`;

  const open = (set: (g: Gap) => void, g: Gap, label: string) => (
    <Button
      type="button"
      variant="secondary"
      aria-label={`${label} (${context(g)})`}
      onClick={() => {
        setRequested(null);
        set(g);
      }}
    >
      {label}
    </Button>
  );
  const lossAction = (g: Gap) => {
    if (g.loss_mode === 'NONE')
      return <p className="max-w-64 text-xs text-ink3">{t('loss.none')}</p>;
    if (g.loss_mode === 'GROUP') {
      return g.cash_session_id && can('requestOtherPaymentGroupLoss')
        ? open(setGrouping, g, t('loss.group.button'))
        : null;
    }
    return can('requestOtherPaymentLoss') ? open(setLosing, g, t('loss.button')) : null;
  };

  return (
    <section className="space-y-3">
      <p className="text-sm text-ink2">{t('gaps.help')}</p>
      {requested ? <RequestedBanner approvalRequestId={requested} /> : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.error ? null : (
        <Card>
          <CardHeader>
            <CardTitle>{t('gaps.title')}</CardTitle>
          </CardHeader>
          <FinanceTable<Gap>
            columns={[
              {
                key: 'method',
                header: t('otherLines.method'),
                cell: (g) => t(`otherMethod.${g.other_method}`),
              },
              {
                key: 'amount',
                align: 'right',
                header: t('gaps.amount'),
                cell: (g) => <Money minor={g.amount} currency={event.currency} />,
              },
              {
                key: 'date',
                header: t('gaps.date'),
                cell: (g) => <DateTime iso={g.created_at} timeZone={event.timezone} />,
              },
              {
                key: 'session',
                header: t('gaps.session'),
                cell: (g) =>
                  g.cash_session_id && can('getCashSession') ? (
                    <Link
                      className="underline"
                      href={`/${locale}/finance/${event.event_id}/cash/${g.cash_session_id}`}
                    >
                      {g.cash_session_id.slice(0, 8)}
                    </Link>
                  ) : (
                    (g.cash_session_id?.slice(0, 8) ?? t('cash.none'))
                  ),
              },
              {
                key: 'action',
                header: t('lines.action'),
                cell: (g) => (
                  <div className="flex flex-wrap gap-2">
                    {can('getOtherPaymentReceipt') ? (
                      <ReceiptViewer otherPaymentId={g.other_payment_id} context={context(g)} />
                    ) : null}
                    {lossAction(g)}
                  </div>
                ),
              },
            ]}
            rows={list.items}
            emptyText={list.loading ? '…' : t('gaps.empty')}
            rowKey={(g) => g.other_payment_id}
          />
        </Card>
      )}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {losing ? (
        <LossRequestPanel
          key={losing.other_payment_id}
          gap={fresh(losing)}
          currency={event.currency}
          onClose={() => setLosing(null)}
          onConflict={list.reload}
          onDone={(r) => {
            setLosing(null);
            setRequested(r.approval_request_id);
          }}
        />
      ) : null}
      {grouping ? (
        <GroupLossDialog
          gap={fresh(grouping)}
          currency={event.currency}
          onClose={() => setGrouping(null)}
          onConflict={list.reload}
          onDone={(id) => {
            setGrouping(null);
            setRequested(id);
          }}
        />
      ) : null}
    </section>
  );
}
