'use client';
import { Combobox } from '@/components/ui/combobox';
import { useState } from 'react';
import { ObjectLabel } from '@/components/object-label';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { MatchDialog, type StatementLine } from './match-dialog';
import { financeMessages } from './messages';
import { FinanceTable } from './finance-table';
import type { MoneyAccount } from './statement-import';
import type { FinanceEvent } from './use-finance-event';

const SELECT = 'block h-9 rounded-r border border-line2 bg-surface px-3 text-sm';

/** Lignes de relevé (par défaut les non rattachées) et rattachement manuel, irréversible. */
export function StatementLines(props: { event: FinanceEvent; accounts: readonly MoneyAccount[] }) {
  const { can } = useStaff();
  // Monté seulement avec le droit : sans lui, aucune requête ne part (elle serait refusée en 403).
  if (!can('listStatementLines')) return null;
  return <StatementLinesList {...props} />;
}

function StatementLinesList({
  event,
  accounts,
}: {
  event: FinanceEvent;
  accounts: readonly MoneyAccount[];
}) {
  const t = useT(financeMessages);
  const { can } = useStaff();
  const [matched, setMatched] = useState<'false' | 'true' | 'all'>('false');
  const [accountId, setAccountId] = useState('');
  const [matching, setMatching] = useState<StatementLine | null>(null);
  const [done, setDone] = useState<StatementLine | null>(null);
  const list = useCursorList<StatementLine>('listStatementLines', {
    ledger_id: event.ledger_id,
    account_id: accountId || undefined,
    matched: matched === 'all' ? undefined : matched,
  });
  const canMatch = can('matchStatementLine');
  const none = t('cash.none');

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap gap-4">
        <label className="space-y-1 text-sm font-medium text-ink">
          <span>{t('lines.filter.matched')}</span>
          <select
            className={SELECT}
            value={matched}
            onChange={(e) => setMatched(e.target.value as typeof matched)}
          >
            <option value="false">{t('lines.filter.unmatched')}</option>
            <option value="true">{t('lines.filter.matchedOnly')}</option>
            <option value="all">{t('lines.filter.all')}</option>
          </select>
        </label>
        <div className="w-72">
          <Combobox
            id="lines-account"
            label={t('lines.filter.account')}
            options={[
              { value: '', label: t('lines.filter.allAccounts') },
              ...accounts.map((a) => ({
                value: a.account_id,
                label: `${a.account_id.slice(0, 8)} (${a.currency})`,
              })),
            ]}
            value={accountId}
            onChange={(v) => setAccountId(v ?? '')}
            emptyText={t('combo.empty')}
          />
        </div>
      </div>
      {done ? (
        <Banner tone="info">
          {t('lines.done', {
            ref: done.external_ref,
            target: done.matched_transaction_id ?? done.matched_anomaly_id ?? none,
          })}
        </Banner>
      ) : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.error ? null : (
        <Card>
          <CardHeader>
            <CardTitle>{t('lines.title')}</CardTitle>
          </CardHeader>
          <FinanceTable<StatementLine>
            columns={[
              { key: 'ref', header: t('lines.ref'), cell: (l) => l.external_ref },
              { key: 'date', header: t('lines.valueDate'), cell: (l) => l.value_date },
              {
                key: 'amount',
                align: 'right',
                header: t('lines.amount'),
                cell: (l) => <Money minor={l.amount} currency={l.currency} />,
              },
              { key: 'currency', header: t('lines.currency'), cell: (l) => l.currency },
              { key: 'source', header: t('lines.source'), cell: (l) => l.source },
              {
                key: 'state',
                header: t('lines.state'),
                cell: (l) =>
                  l.matched ? (
                    <Badge tone="ok">{t('lines.state.matched')}</Badge>
                  ) : canMatch ? (
                    <Badge tone="gold">{t('lines.state.toMatch')}</Badge>
                  ) : (
                    <Badge tone="warn">{t('lines.state.unmatched')}</Badge>
                  ),
              },
              {
                key: 'target',
                header: t('lines.target'),
                cell: (l) =>
                  l.matched_transaction_id
                    ? t('lines.target.transaction', { id: l.matched_transaction_id.slice(0, 8) })
                    : l.matched_anomaly_id
                      ? t('lines.target.anomaly', { id: l.matched_anomaly_id.slice(0, 8) })
                      : none,
              },
              {
                key: 'by',
                header: t('lines.matchedBy'),
                cell: (l) =>
                  l.matched ? (
                    l.matched_by ? (
                      <ObjectLabel type="user" id={l.matched_by} />
                    ) : (
                      t('lines.auto')
                    )
                  ) : (
                    none
                  ),
              },
              {
                key: 'at',
                header: t('lines.matchedAt'),
                cell: (l) =>
                  l.matched_at ? <DateTime iso={l.matched_at} timeZone={event.timezone} /> : none,
              },
              {
                key: 'action',
                header: t('lines.action'),
                cell: (l) =>
                  canMatch && !l.matched ? (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setDone(null);
                        setMatching(l);
                      }}
                    >
                      {t('lines.match')}
                    </Button>
                  ) : null,
              },
            ]}
            rows={list.items}
            emptyText={list.loading ? '…' : t('lines.empty')}
            rowKey={(l) => String(l.statement_line_id)}
          />
        </Card>
      )}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {matching ? (
        <MatchDialog
          key={matching.statement_line_id}
          line={matching}
          eventId={event.event_id}
          ledgerId={event.ledger_id}
          onClose={() => setMatching(null)}
          onDone={(l) => {
            setMatching(null);
            setDone(l);
          }}
        />
      ) : null}
    </section>
  );
}
