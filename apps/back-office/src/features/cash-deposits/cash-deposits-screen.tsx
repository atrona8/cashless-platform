'use client';
// ORG-23 : dépôts en banque des espèces du grand livre d'un événement, et demande d'un nouveau dépôt.
// Les montants sont des entiers en unités mineures ; la note de décision et les motifs d'échec ne sont jamais rendus.
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { EmptyState } from '@/components/empty-state';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { EventPicker, type PickerEvent } from '@/features/identity-checks/event-picker';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { DepositPanel, type DepositRequested } from './deposit-panel';
import { CASH_DEPOSITS_MESSAGES } from './messages';

type Deposit = Ok<'listCashDeposits'>['data'][number];
const STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'EXECUTED', 'FAILED'] as const;
const TONES: Record<string, BadgeTone> = {
  PENDING: 'info',
  APPROVED: 'info',
  REJECTED: 'neutral',
  EXPIRED: 'neutral',
  EXECUTED: 'ok',
  FAILED: 'danger',
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SELECT =
  'h-9 rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2';

export function CashDepositsScreen() {
  return (
    <RequireOperation op="listCashDeposits">
      <Screen />
    </RequireOperation>
  );
}

function Screen() {
  const t = useT(CASH_DEPOSITS_MESSAGES);
  const { operatorId } = useStaff();
  const fromUrl = useSearchParams()?.get('event') ?? '';
  const [event, setEvent] = useState<string | null>(UUID.test(fromUrl) ? fromUrl : null);
  const [events, setEvents] = useState<readonly PickerEvent[]>([]);
  const chosen = events.find((e) => e.event_id === event) ?? null;
  return (
    <>
      <PageHeader title={t('title')} />
      {operatorId === '' ? (
        <Banner tone="info">{t('event.noOperator')}</Banner>
      ) : (
        <div className="mb-4 max-w-md">
          <EventPicker
            id="deposit-event"
            label={t('event.label')}
            emptyText={t('event.empty')}
            operatorId={operatorId}
            value={event}
            onChange={setEvent}
            onItems={setEvents}
          />
        </div>
      )}
      {chosen ? (
        <Deposits key={chosen.ledger_id} ledgerId={chosen.ledger_id} currency={chosen.currency} />
      ) : (
        <EmptyState text={t('event.required')} />
      )}
    </>
  );
}

function Deposits({ ledgerId, currency }: { ledgerId: string; currency: string }) {
  const t = useT(CASH_DEPOSITS_MESSAGES);
  const locale = useLocale();
  const { can } = useStaff();
  const [status, setStatus] = useState('');
  const [panel, setPanel] = useState(false);
  const [created, setCreated] = useState<DepositRequested | null>(null);
  const list = useCursorList<Deposit>('listCashDeposits', {
    ledger_id: ledgerId,
    status: status || undefined,
  });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Label htmlFor="deposit-status">{t('filter.status')}</Label>
          <select
            id="deposit-status"
            className={SELECT}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">{t('filter.all')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </select>
        </div>
        {can('requestCashDeposit') ? (
          <Button type="button" onClick={() => setPanel(true)}>
            {t('request.button')}
          </Button>
        ) : null}
      </div>
      {created ? (
        <Banner tone="info" role="status" className="mb-4">
          <p className="font-medium">{t('created.title')}</p>
          <p className="text-sm">{t('created.text')}</p>
          <Link
            className="text-sm underline"
            href={`/${locale}/approvals/${created.approval_request_id}`}
          >
            {t('created.link')}
          </Link>
        </Banner>
      ) : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {!list.error ? (
        <DataTable<Deposit>
          emptyText={list.loading ? t('loading') : t('empty')}
          rows={list.items}
          rowKey={(d) => d.approval_request_id}
          columns={[
            {
              key: 'requested',
              header: t('col.requested'),
              cell: (d) => <DateTime iso={d.requested_at} />,
            },
            {
              key: 'amount',
              header: t('col.amount'),
              cell: (d) => <Money minor={d.amount} currency={d.currency} />,
            },
            { key: 'reference', header: t('col.reference'), cell: (d) => d.bank_reference },
            {
              key: 'status',
              header: t('col.status'),
              cell: (d) => (
                <Badge tone={TONES[d.status] ?? 'neutral'}>
                  {(STATUSES as readonly string[]).includes(d.status)
                    ? t(`status.${d.status}`)
                    : d.status}
                </Badge>
              ),
            },
            {
              key: 'by',
              header: t('col.requestedBy'),
              cell: (d) => <ObjectLabel type="user" id={d.requested_by} />,
            },
            {
              key: 'decided',
              header: t('col.decided'),
              cell: (d) => (d.decided_at ? <DateTime iso={d.decided_at} /> : '—'),
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {panel ? (
        <DepositPanel
          ledgerId={ledgerId}
          currency={currency}
          onClose={() => setPanel(false)}
          onDone={(r) => {
            setCreated(r);
            setPanel(false);
          }}
        />
      ) : null}
    </>
  );
}
