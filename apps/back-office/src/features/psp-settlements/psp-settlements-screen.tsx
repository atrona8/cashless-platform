'use client';
// PLT-13 : virements des PSP vers la banque (ADR-429). La plateforme choisit un prestataire puis un événement,
// lit le solde de chaque PSP, demande un virement et approuve celui qu'un autre administrateur a demandé.
// Affichage seulement : chaque droit est jugé par l'API.
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Label } from '@/components/ui/label';
import { useOptionsFrom } from '@/components/ui/use-options';
import { useAccountLabel } from '@/features/accounts/account-label';
import { canDecide } from '@/features/approvals/can-decide';
import { needsRecentAuth, ReauthRead } from '@/features/approvals/reauth-read';
import type { DecisionOutcome } from '@/features/approvals/use-decision';
import { EventPicker, type PickerEvent } from '@/features/identity-checks/event-picker';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { formatMoney } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { StaffOperatorScope, useStaff } from '@/lib/staff/staff-context';
import { DecisionDialog } from './decision-dialog';
import { PSP_SETTLEMENT_MESSAGES } from './messages';
import { RequestPanel, type PspBalance, type SettlementRequested } from './request-panel';

type Settlement = Ok<'listPspSettlements'>['data'][number];
type Operator = Ok<'listOperators'>['data'][number];
const STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED', 'EXECUTED', 'FAILED'] as const;
const TONES: Record<Settlement['status'], BadgeTone> = {
  PENDING: 'info',
  APPROVED: 'info',
  REJECTED: 'neutral',
  EXPIRED: 'neutral',
  EXECUTED: 'ok',
  FAILED: 'danger',
};
/** Vie d'une demande d'approbation (contrat, `expires_at`) : la liste ne rend pas l'échéance. */
const LIFETIME_MS = 24 * 3600 * 1000;
const PSP_PREFIX = 'A-PSP-';
const SELECT =
  'h-9 rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2';

const operatorOption = (o: Operator) => ({ value: o.operator_id, label: o.legal_name });
const expiresAt = (s: Settlement): string =>
  new Date(new Date(s.requested_at).getTime() + LIFETIME_MS).toISOString();

export function PspSettlementsScreen() {
  return (
    <RequireOperation op="listPspSettlements">
      <Screen />
    </RequireOperation>
  );
}

function Screen() {
  const t = useT(PSP_SETTLEMENT_MESSAGES);
  const operators = useCursorList<Operator>('listOperators', {});
  const [operatorId, setOperatorId] = useState('');
  const options = useOptionsFrom(operators.items, operatorOption);
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      {operators.error ? <ErrorBanner error={operators.error} onRetry={operators.reload} /> : null}
      <div className="mb-4 max-w-md">
        <Combobox
          id="settlement-operator"
          label={t('operator')}
          options={options}
          value={operatorId || null}
          onChange={(v) => setOperatorId(v ?? '')}
          loading={operators.loading}
          emptyText={t('operator.empty')}
        />
      </div>
      <LoadMore
        hasMore={operators.hasMore}
        onLoadMore={operators.loadMore}
        loading={operators.loading}
      />
      {operatorId ? (
        // Les noms (événement, personnes) se lisent chez le prestataire choisi.
        <StaffOperatorScope key={operatorId} operatorId={operatorId}>
          <Events operatorId={operatorId} />
        </StaffOperatorScope>
      ) : (
        <EmptyState text={t('operator.pick')} />
      )}
    </>
  );
}

function Events({ operatorId }: { operatorId: string }) {
  const t = useT(PSP_SETTLEMENT_MESSAGES);
  const [eventId, setEventId] = useState<string | null>(null);
  const [events, setEvents] = useState<readonly PickerEvent[]>([]);
  const chosen = events.find((e) => e.event_id === eventId);
  return (
    <>
      <div className="mb-4 max-w-md">
        <EventPicker
          id="settlement-event"
          label={t('event')}
          emptyText={t('event.empty')}
          operatorId={operatorId}
          value={eventId}
          onChange={setEventId}
          onItems={setEvents}
        />
      </div>
      {chosen ? (
        <Settlements key={chosen.ledger_id} event={chosen} />
      ) : (
        <EmptyState text={t('event.pick')} />
      )}
    </>
  );
}

function Settlements({ event }: { event: PickerEvent }) {
  const t = useT(PSP_SETTLEMENT_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can, roles, profile } = useStaff();
  const account = useAccountLabel();
  const [status, setStatus] = useState('');
  const [requesting, setRequesting] = useState(false);
  const [created, setCreated] = useState<SettlementRequested | null>(null);
  const [deciding, setDeciding] = useState<{ row: Settlement; mode: 'approve' | 'reject' } | null>(
    null,
  );
  const [notice, setNotice] = useState<{
    tone: 'success' | 'info' | 'danger';
    text: string;
  } | null>(null);
  const position = useQuery({
    queryKey: ['getPlatformCashPosition'],
    queryFn: () => bffGet<Ok<'getPlatformCashPosition'>>('getPlatformCashPosition', {}),
  });
  const list = useCursorList<Settlement>('listPspSettlements', {
    ledger_id: event.ledger_id,
    status: status || undefined,
  });
  // Soldes tels que l'API les donne : rien n'est calculé ici.
  const psps: PspBalance[] = (
    position.data?.events.find((e) => e.ledger_id === event.ledger_id)?.accounts ?? []
  )
    .filter((a) => a.account_code.startsWith(PSP_PREFIX))
    .map((a) => ({
      channel: a.account_code.slice(PSP_PREFIX.length),
      label: account(a.account_code),
      balance: a.balance,
    }));
  const pspLabel = (channel: string) => account(`${PSP_PREFIX}${channel}`);
  const money = (s: Settlement) => formatMoney(s.amount, s.currency, locale);
  const settable = event.status === 'LIVE' || event.status === 'RECONCILING';

  const decided = (row: Settlement, outcome: DecisionOutcome): void => {
    setDeciding(null);
    setCreated(null);
    list.reload();
    void position.refetch();
    if (outcome.kind === 'stale') {
      setNotice({ tone: 'info', text: t('outcome.stale') });
      return;
    }
    const { status: result, failure_reason: reason } = outcome.request;
    setNotice({
      tone: result === 'EXECUTED' ? 'success' : result === 'FAILED' ? 'danger' : 'info',
      text: t(`outcome.${result}`, { amount: money(row), reason: reason ?? '' }),
    });
  };

  return (
    <div className="space-y-4">
      {settable ? null : <Banner tone="warn">{t('status.warning')}</Banner>}
      <Card>
        <CardHeader>
          <CardTitle>{t('balances.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          {position.error ? (
            <ErrorBanner error={position.error} onRetry={() => void position.refetch()} />
          ) : position.isPending ? (
            <p className="text-sm text-ink2">{tc('loading')}</p>
          ) : psps.length === 0 ? (
            <p className="text-sm text-ink2">{t('balances.empty')}</p>
          ) : (
            <dl className="grid max-w-md gap-2 text-sm">
              {psps.map((p) => (
                <div key={p.channel} className="flex justify-between gap-4">
                  <dt className="text-ink2">{p.label}</dt>
                  <dd>
                    <Money minor={p.balance} currency={event.currency} />
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </CardContent>
      </Card>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor="settlement-status">{t('filter.status')}</Label>
          <select
            id="settlement-status"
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
        {can('requestPspSettlement') ? (
          <Button type="button" onClick={() => setRequesting(true)} disabled={psps.length === 0}>
            {t('request.button')}
          </Button>
        ) : null}
      </div>
      {created ? (
        <Banner tone="info" role="status">
          <p className="font-medium">{t('created.title')}</p>
          <p className="text-sm">{t('created.text')}</p>
          <Link
            className="text-sm underline"
            href={`/${locale}/approvals/${created.approval_request_id}`}
          >
            {t('row.detail')}
          </Link>
        </Banner>
      ) : null}
      {notice ? (
        <Banner tone={notice.tone} role={notice.tone === 'danger' ? 'alert' : 'status'}>
          {notice.text}
        </Banner>
      ) : null}
      {list.error ? (
        <ErrorBanner error={list.error} onRetry={list.reload} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{t('list.title')}</CardTitle>
          </CardHeader>
          <DataTable<Settlement>
            emptyText={list.loading ? t('list.loading') : t('list.empty')}
            rows={list.items}
            rowKey={(s) => s.approval_request_id}
            columns={[
              {
                key: 'requested',
                header: t('col.requested'),
                cell: (s) => <DateTime iso={s.requested_at} />,
              },
              { key: 'psp', header: t('col.psp'), cell: (s) => pspLabel(s.channel) },
              {
                key: 'amount',
                header: t('col.amount'),
                cell: (s) => <Money minor={s.amount} currency={s.currency} />,
              },
              {
                key: 'reference',
                header: t('col.reference'),
                cell: (s) => <span className="break-all">{s.bank_reference}</span>,
              },
              {
                key: 'status',
                header: t('col.status'),
                cell: (s) => <Badge tone={TONES[s.status]}>{t(`status.${s.status}`)}</Badge>,
              },
              {
                key: 'by',
                header: t('col.requestedBy'),
                cell: (s) =>
                  s.requested_by === profile.user_id ? (
                    t('you')
                  ) : (
                    <ObjectLabel type="user" id={s.requested_by} />
                  ),
              },
              {
                key: 'actions',
                header: t('col.actions'),
                cell: (s) => {
                  const offered = canDecide(
                    {
                      status: s.status,
                      requested_by: s.requested_by,
                      expires_at: expiresAt(s),
                      action: 'PSP_SETTLEMENT',
                    },
                    profile.user_id,
                    can,
                    Date.now(),
                    roles,
                  );
                  return (
                    <div className="flex flex-wrap items-center gap-2">
                      {offered ? (
                        <>
                          <Button
                            size="sm"
                            onClick={() => setDeciding({ row: s, mode: 'approve' })}
                          >
                            {t('row.approve')}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setDeciding({ row: s, mode: 'reject' })}
                          >
                            {t('row.reject')}
                          </Button>
                        </>
                      ) : null}
                      {s.status === 'PENDING' && s.requested_by === profile.user_id ? (
                        <span className="text-[13px] text-ink2">{t('row.waiting')}</span>
                      ) : null}
                      {s.status === 'FAILED' ? <FailureReason id={s.approval_request_id} /> : null}
                      <Link
                        className="text-[13px] underline"
                        href={`/${locale}/approvals/${s.approval_request_id}`}
                      >
                        {t('row.detail')}
                      </Link>
                    </div>
                  );
                },
              },
            ]}
          />
        </Card>
      )}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {requesting ? (
        <RequestPanel
          ledgerId={event.ledger_id}
          currency={event.currency}
          psps={psps}
          onClose={() => setRequesting(false)}
          onDone={(r) => {
            setRequesting(false);
            setNotice(null);
            setCreated(r);
            list.reload();
          }}
        />
      ) : null}
      {deciding ? (
        <DecisionDialog
          approvalRequestId={deciding.row.approval_request_id}
          mode={deciding.mode}
          vars={{
            amount: money(deciding.row),
            psp: pspLabel(deciding.row.channel),
            reference: deciding.row.bank_reference,
          }}
          onDone={(outcome) => decided(deciding.row, outcome)}
          onClose={() => setDeciding(null)}
        />
      ) : null}
    </div>
  );
}

/** Motif d'échec : la liste ne le rend pas ; la demande se lit à la demande, avec une connexion récente. */
function FailureReason({ id }: { id: string }) {
  const t = useT(PSP_SETTLEMENT_MESSAGES);
  const [open, setOpen] = useState(false);
  const q = useQuery({
    queryKey: ['getApprovalRequest', id],
    queryFn: () =>
      bffGet<Ok<'getApprovalRequest'>>('getApprovalRequest', { approval_request_id: id }),
    enabled: open,
    retry: false,
  });
  if (!open) {
    return (
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
        {t('row.reason')}
      </Button>
    );
  }
  if (needsRecentAuth(q.error)) return <ReauthRead onDone={() => void q.refetch()} />;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data) return <span className="text-[13px] text-ink2">{t('list.loading')}</span>;
  return <span className="text-[13px] text-red">{q.data.failure_reason ?? t('reason.none')}</span>;
}
