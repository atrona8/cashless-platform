'use client';
// Versements d'un grand livre dont la plateforme encaisse les fonds (ADR-313, ADR-413, ADR-418, ADR-420).
// La plateforme agit ; le prestataire lit, et demande seulement la redevance et le compte légal ;
// l'organisateur n'a aucun accès (l'API lui répond 403 : rien ne lui est montré ni appelé).
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { components } from '@cashless/contracts';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { PaymentMethodBadge } from '@/components/payment-method-badge';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { CsvDownloadButton } from '@/features/finance/csv-download';
import { FinanceTable } from '@/features/finance/finance-table';
import { financeMessages } from '@/features/finance/messages';
import type { FinanceEvent } from '@/features/finance/use-finance-event';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { formatDate } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { useObjectNames } from '@/lib/names/use-object-name';
import { useStaff } from '@/lib/staff/staff-context';
import { COHERENCE_MESSAGES } from '@/features/coherence/messages';
import { BatchRequestDialog } from './batch-request-dialog';
import { JustificationPanel } from './justification-panel';
import { payoutsMessages } from './messages';
import { PartyLabel } from './payee-label';
import { PendingBatchBanner, type PendingBatch } from './pending-banner';
import {
  PayoutActionDialog,
  PayoutActions,
  pendingResult,
  type Payout,
  type Selected,
} from './single-payout-actions';

type Entitlement = components['schemas']['PayoutEntitlement'];

// Borne de la recherche de la ligne de la plateforme (20 pages de 50 parties).
const MAX_RIGHT_PAGES = 20;

const STATUSES = ['PREPARED', 'BLOCKED', 'INITIATED', 'CONFIRMED', 'FAILED'] as const;
const TONE: Record<Payout['status'], BadgeTone> = {
  PREPARED: 'neutral',
  BLOCKED: 'danger',
  INITIATED: 'warn',
  CONFIRMED: 'ok',
  FAILED: 'danger',
};

export function PlatformModelPayouts({ event }: { event: FinanceEvent }) {
  const t = useT(payoutsMessages);
  const { can, roles } = useStaff();
  if (!roles.has('PLATFORM_ADMIN') && !roles.has('OPERATOR_ADMIN')) {
    return <Banner tone="info">{t('restricted')}</Banner>;
  }
  return (
    <div className="space-y-8">
      {can('listPayoutEntitlements') ? <Rights event={event} /> : null}
      {can('listPayouts') ? <List event={event} /> : null}
    </div>
  );
}

/** Droits du prestataire et de la plateforme ; demande à deux de la redevance ou du compte légal. */
function Rights({ event }: { event: FinanceEvent }) {
  const t = useT(payoutsMessages);
  const tf = useT(financeMessages);
  const { can } = useStaff();
  const [requesting, setRequesting] = useState(false);
  const [pending, setPending] = useState<PendingBatch | null>(null);
  const ent = useCursorList<Entitlement>('listPayoutEntitlements', { ledger_id: event.ledger_id });
  const money = (minor: number, currency: string) => <Money minor={minor} currency={currency} />;
  // Le contrat ne filtre pas par partie : les pages sont lues jusqu'à la ligne de la plateforme. Une liste
  // incomplète ne propose aucune demande (elle n'offrirait que le compte légal).
  const found = ent.items.some((e) => e.party_kind === 'PLATFORM');
  const searching = !found && ent.hasMore && !ent.error && ent.pageCount < MAX_RIGHT_PAGES;
  const complete = found || (!ent.loading && !ent.hasMore && !ent.error);
  const incomplete = !complete && !ent.loading && !searching;
  const { loading, loadMore } = ent;
  useEffect(() => {
    if (searching && !loading) loadMore();
  }, [searching, loading, loadMore]);
  // Le versement unique du prestataire est préparé par le système : il ne se demande jamais.
  const royalty = ent.items.filter((e) => e.party_kind === 'PLATFORM');
  const kinds = new Map(ent.items.map((e) => [e.party_id, e.party_kind]));
  return (
    <section className="space-y-3">
      {pending ? <PendingBatchBanner batch={pending} kinds={kinds} /> : null}
      {can('requestPayoutBatch') ? (
        <Button onClick={() => setRequesting(true)} disabled={!complete}>
          {t('request.button')}
        </Button>
      ) : null}
      {ent.error ? <ErrorBanner error={ent.error} onRetry={ent.reload} /> : null}
      {incomplete && can('requestPayoutBatch') ? (
        <Banner tone="warn" role="alert">
          {t('rights.incomplete')}
        </Banner>
      ) : null}
      {ent.error ? null : (
        <Card>
          <CardHeader>
            <CardTitle>{tf('payouts.entitlements')}</CardTitle>
          </CardHeader>
          <FinanceTable<Entitlement>
            columns={[
              {
                key: 'party',
                header: tf('payouts.party'),
                cell: (e) => <PartyLabel kind={e.party_kind} id={e.party_id} />,
              },
              {
                key: 'net',
                align: 'right',
                header: tf('payouts.netClaim'),
                cell: (e) => money(e.net_claim, e.currency),
              },
              {
                key: 'pending',
                align: 'right',
                header: tf('payouts.pending'),
                cell: (e) => money(e.pending_payouts, e.currency),
              },
              {
                key: 'avail',
                align: 'right',
                header: tf('payouts.available'),
                cell: (e) => money(e.available, e.currency),
              },
            ]}
            rows={ent.items}
            emptyText={ent.loading ? '…' : tf('payouts.entitlements.empty')}
            rowKey={(e) => `${e.party_kind}:${e.party_id}`}
          />
        </Card>
      )}
      <LoadMore hasMore={ent.hasMore} onLoadMore={ent.loadMore} loading={ent.loading} />
      {requesting ? (
        <BatchRequestDialog
          ledgerId={event.ledger_id}
          currency={event.currency}
          entitlements={royalty}
          allowLegal
          onClose={() => setRequesting(false)}
          onPending={(b) => {
            setRequesting(false);
            setPending(b);
          }}
        />
      ) : null}
    </section>
  );
}

function List({ event }: { event: FinanceEvent }) {
  const t = useT(payoutsMessages);
  const tf = useT(financeMessages);
  const tg = useT(COHERENCE_MESSAGES);
  const locale = useLocale();
  const { can } = useStaff();
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState<Selected | null>(null);
  const [notice, setNotice] = useState<{ key: string; refused: boolean } | null>(null);
  const list = useCursorList<Payout>('listPayouts', {
    ledger_id: event.ledger_id,
    status: status || undefined,
  });
  const operatorName = useObjectNames([{ type: 'operator', id: event.operator_id }])[0];
  const beneficiary = (p: Payout): string =>
    p.beneficiary_party_id === null
      ? t('beneficiary.LEGAL')
      : p.beneficiary_party_id === event.operator_id
        ? (operatorName ?? tg('party.OPERATOR'))
        : tg('party.PLATFORM');
  const close = () => setSelected(null);
  // Les lignes affichées sont retirées jusqu'à la relecture : aucune action sur un état périmé.
  const reread = () => void qc.resetQueries({ queryKey: ['listPayouts'] });
  const open = (s: Selected) => {
    setNotice(null);
    setSelected(s);
  };

  return (
    <section className="space-y-3">
      {notice ? (
        <Banner tone={notice.refused ? 'warn' : 'info'} role={notice.refused ? 'alert' : 'status'}>
          {t(notice.key)}
        </Banner>
      ) : null}
      <label className="block space-y-1 text-sm font-medium text-ink">
        <span>{tf('payouts.status')}</span>
        <select
          className="block h-9 rounded-r border border-line2 bg-surface px-3 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">{tf('payouts.status.all')}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {tf(`payouts.status.${s}`)}
            </option>
          ))}
        </select>
      </label>
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.error ? null : (
        <Card>
          <CardHeader>
            <CardTitle>{tf('payouts.list')}</CardTitle>
          </CardHeader>
          <FinanceTable<Payout>
            columns={[
              {
                key: 'due',
                header: t('col.due'),
                cell: (p) => (p.due_date ? formatDate(p.due_date, 'UTC', locale) : tf('cash.none')),
              },
              {
                key: 'date',
                header: t('justification.col.date'),
                cell: (p) =>
                  p.status === 'PREPARED' || p.status === 'BLOCKED' ? (
                    tf('cash.none')
                  ) : (
                    <DateTime iso={p.initiated_at} timeZone={event.timezone} />
                  ),
              },
              { key: 'who', header: tf('payouts.beneficiary'), cell: beneficiary },
              {
                key: 'amount',
                align: 'right',
                header: tf('payouts.amount'),
                cell: (p) => <Money minor={p.amount} currency={p.currency} />,
              },
              {
                key: 'method',
                header: tf('payouts.method'),
                // Un versement préparé par le système n'a pas de moyen choisi.
                cell: (p) =>
                  p.approval_request_id === null ? (
                    tf('cash.none')
                  ) : (
                    <PaymentMethodBadge kind={p.method} label={tf(`payouts.method.${p.method}`)} />
                  ),
              },
              {
                key: 'status',
                header: tf('payouts.status'),
                cell: (p) => (
                  <Badge tone={TONE[p.status]}>{tf(`payouts.status.${p.status}`)}</Badge>
                ),
              },
              { key: 'details', header: t('col.details'), cell: (p) => <Details payout={p} /> },
              {
                key: 'actions',
                header: t('actions'),
                cell: (p) => (
                  <div className="space-y-2">
                    <PayoutActions payout={p} onSelect={open} />
                    {p.approval_request_id !== null && can('exportPayoutBatch') ? (
                      <CsvDownloadButton
                        op="exportPayoutBatch"
                        params={{
                          ledger_id: event.ledger_id,
                          approval_request_id: p.approval_request_id,
                        }}
                        label={t('export.button')}
                        fallbackName="lot-versements.csv"
                      />
                    ) : null}
                  </div>
                ),
              },
            ]}
            rows={list.items}
            emptyText={list.loading ? '…' : tf('payouts.list.empty')}
            rowKey={(p) => p.payout_id}
          />
        </Card>
      )}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {selected?.kind === 'justification' ? (
        <JustificationPanel payout={selected.payout} onClose={close} />
      ) : selected ? (
        <PayoutActionDialog
          selected={{ kind: selected.kind, payout: selected.payout }}
          who={beneficiary(selected.payout)}
          onClose={close}
          onDone={(key) => {
            close();
            setNotice({ key, refused: false });
            reread();
          }}
          onRefused={(key) => {
            close();
            setNotice({ key, refused: true });
            reread();
          }}
        />
      ) : null}
    </section>
  );
}

function Details({ payout: p }: { payout: Payout }) {
  const t = useT(payoutsMessages);
  const tf = useT(financeMessages);
  const pending = pendingResult(p);
  const line = pending
    ? t(pending.paid ? 'detail.pendingPaid' : 'detail.pendingFailed', { text: pending.text })
    : p.status === 'BLOCKED'
      ? t('detail.blocked', { text: p.blocked_reason ?? '' })
      : p.external_reference
        ? t('detail.reference', { text: p.external_reference })
        : p.failure_reason
          ? t('detail.failure', { text: p.failure_reason })
          : tf('cash.none');
  return <span className="text-[13px] text-ink2">{line}</span>;
}
