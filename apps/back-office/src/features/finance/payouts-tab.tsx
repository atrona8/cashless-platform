'use client';
import { useEffect, useMemo, useState } from 'react';
import type { components } from '@cashless/contracts';
import { PaymentMethodBadge } from '@/components/payment-method-badge';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { useCursorList, type CursorList } from '@/lib/api/use-cursor-list';
import { Button } from '@/components/ui/button';
import { BatchRequestDialog } from '@/features/payouts/batch-request-dialog';
import { ConfirmPayoutDialog } from '@/features/payouts/confirm-payout-dialog';
import { payoutsMessages } from '@/features/payouts/messages';
import { PartyLabel, PayeeLabel } from '@/features/payouts/payee-label';
import { kindsByParty, payoutGate, type PayoutGate } from '@/features/payouts/payout-roles';
import { COHERENCE_MESSAGES } from '@/features/coherence/messages';
import { ReasonNote } from '@/features/coherence/reason-note';
import { PlatformModelPayouts } from '@/features/payouts/platform-model';
import { PendingBatchBanner, type PendingBatch } from '@/features/payouts/pending-banner';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { CsvDownloadButton } from './csv-download';
import { financeMessages } from './messages';
import { FinanceTable } from './finance-table';
import type { FinanceEvent } from './use-finance-event';

type Entitlement = components['schemas']['PayoutEntitlement'];
type Payout = components['schemas']['Payout'];

const STATUS_TONE: Record<Payout['status'], BadgeTone> = {
  PREPARED: 'neutral',
  BLOCKED: 'danger',
  INITIATED: 'warn',
  CONFIRMED: 'ok',
  FAILED: 'danger',
};

/** Lit toutes les pages d'une liste : un choix qui en dépend ne se fonde jamais sur la première page seule. */
function useExhaust<T>(list: CursorList<T>): boolean {
  const { hasMore, loading, error, loadMore } = list;
  useEffect(() => {
    if (hasMore && !loading && !error) loadMore();
  }, [hasMore, loading, error, loadMore]);
  return !hasMore && !loading && !list.error;
}

/**
 * Droits et versements ; actions (lot, confirmation, export) masquées sans droit : l'API reste seule juge.
 * Un lot demandé répond `202` : bandeau d'attente, jamais « versé ». Montants toujours ceux de l'API.
 */
export function PayoutsTab({ event }: { event: FinanceEvent }) {
  return event.funds_model === 'PLATFORM' ? (
    <PlatformModelPayouts event={event} />
  ) : (
    <LegacyPayouts event={event} />
  );
}

/** Grand livre ancien : chaque partie garde ses droits et ses lots (inchangé). */
function LegacyPayouts({ event }: { event: FinanceEvent }) {
  const t = useT(financeMessages);
  const tp = useT(payoutsMessages);
  const tg = useT(COHERENCE_MESSAGES);
  const { can, roles, profile } = useStaff();
  const [requesting, setRequesting] = useState(false);
  const [pendingBatch, setPendingBatch] = useState<PendingBatch | null>(null);
  const [confirming, setConfirming] = useState<Payout | null>(null);
  const [doneNotice, setDoneNotice] = useState(false);
  const [status, setStatus] = useState('');
  const ent = useCursorList<Entitlement>('listPayoutEntitlements', { ledger_id: event.ledger_id });
  const pay = useCursorList<Payout>('listPayouts', {
    ledger_id: event.ledger_id,
    status: status || undefined,
  });
  // Tous les versements du grand livre, sans le filtre de statut : un lot mêle des statuts, son rôle exigé dépend
  // de tous ses bénéficiaires (même clé de requête que `pay` quand le filtre est vide).
  const allPay = useCursorList<Payout>('listPayouts', { ledger_id: event.ledger_id });
  const entComplete = useExhaust(ent);
  const allPayComplete = useExhaust(allPay);
  const kinds = useMemo(() => kindsByParty(ent.items), [ent.items]);
  // Rôle exigé selon le bénéficiaire (ADR-204) : seuls les droits dont la personne tient le rôle se demandent en lot.
  const requestable = entComplete
    ? ent.items.filter((e) => payoutGate(roles, [e.party_kind]).ok)
    : [];
  // Compte légal (sans titulaire) : nature lue avant tout identifiant.
  const kindOf = (p: Payout) =>
    p.beneficiary_party_id === null ? 'LEGAL' : kinds.get(p.beneficiary_party_id);
  const gateReason = (g: PayoutGate) => (g.ok ? null : tg(`payout.gate.${g.reason}`));
  const lotGate = (p: Payout): PayoutGate =>
    !entComplete || !allPayComplete || p.approval_request_id === null
      ? { ok: false, reason: 'unknown' }
      : payoutGate(
          roles,
          allPay.items
            .filter((x) => x.approval_request_id === p.approval_request_id)
            .map((x) => kindOf(x)),
        );
  const money = (minor: number, currency: string) => <Money minor={minor} currency={currency} />;

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        {pendingBatch ? <PendingBatchBanner batch={pendingBatch} kinds={kinds} /> : null}
        {doneNotice ? (
          <p role="status" className="text-sm text-ink2">
            {tp('confirm.done')}
          </p>
        ) : null}
        {can('requestPayoutBatch') ? (
          <div>
            <Button
              onClick={() => setRequesting(true)}
              disabled={requestable.length === 0}
              aria-describedby={
                entComplete && ent.items.length > 0 && requestable.length === 0
                  ? 'payout-request-reason'
                  : undefined
              }
            >
              {tp('request.button')}
            </Button>
            {entComplete && ent.items.length > 0 && requestable.length === 0 ? (
              <ReasonNote id="payout-request-reason" className="mt-1">
                {tg('payout.request.none')}
              </ReasonNote>
            ) : null}
          </div>
        ) : null}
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
                  cell: (p) => <PayeeLabel kind={kindOf(p)} id={p.beneficiary_party_id ?? ''} />,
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
                  cell: (p) => (
                    <PaymentMethodBadge kind={p.method} label={t(`payouts.method.${p.method}`)} />
                  ),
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
                ...(can('confirmPayout') || can('exportPayoutBatch')
                  ? [
                      {
                        key: 'actions',
                        header: tp('actions'),
                        cell: (p: Payout) => (
                          <div className="flex flex-wrap items-start gap-2">
                            {can('confirmPayout') && p.status === 'INITIATED' ? (
                              <ConfirmAction
                                payout={p}
                                gate={
                                  entComplete
                                    ? payoutGate(roles, [kindOf(p)])
                                    : { ok: false, reason: 'unknown' }
                                }
                                label={tp('confirm.button')}
                                reason={gateReason}
                                onClick={() => {
                                  setDoneNotice(false);
                                  setConfirming(p);
                                }}
                              />
                            ) : null}
                            {can('exportPayoutBatch') && p.approval_request_id !== null ? (
                              <ExportAction
                                gate={lotGate(p)}
                                payoutId={p.payout_id}
                                reason={gateReason}
                                ledgerId={event.ledger_id}
                                approvalRequestId={p.approval_request_id}
                                label={tp('export.button')}
                              />
                            ) : null}
                          </div>
                        ),
                      },
                    ]
                  : []),
              ]}
              rows={pay.items}
              emptyText={pay.loading ? '…' : t('payouts.list.empty')}
              rowKey={(p) => p.payout_id}
            />
          </Card>
        )}
        <LoadMore hasMore={pay.hasMore} onLoadMore={pay.loadMore} loading={pay.loading} />
      </section>
      {requesting ? (
        <BatchRequestDialog
          ledgerId={event.ledger_id}
          currency={event.currency}
          entitlements={requestable}
          onClose={() => setRequesting(false)}
          onPending={(b) => {
            setRequesting(false);
            setPendingBatch(b);
          }}
        />
      ) : null}
      {confirming ? (
        <ConfirmPayoutDialog
          payoutId={confirming.payout_id}
          failureAllowed={
            ![confirming.initiated_by, confirming.approved_by].includes(profile.user_id)
          }
          onClose={() => setConfirming(null)}
          onDone={() => {
            setConfirming(null);
            setDoneNotice(true);
            pay.reload();
            ent.reload();
          }}
        />
      ) : null}
    </div>
  );
}

function ConfirmAction({
  payout,
  gate,
  label,
  reason,
  onClick,
}: {
  payout: Payout;
  gate: PayoutGate;
  label: string;
  reason: (g: PayoutGate) => string | null;
  onClick: () => void;
}) {
  const id = `confirm-reason-${payout.payout_id}`;
  return (
    <div>
      <Button
        size="sm"
        variant="secondary"
        disabled={!gate.ok}
        aria-describedby={gate.ok ? undefined : id}
        onClick={onClick}
      >
        {label}
      </Button>
      {gate.ok ? null : <ReasonNote id={id}>{reason(gate) ?? ''}</ReasonNote>}
    </div>
  );
}

function ExportAction({
  gate,
  reason,
  payoutId,
  ledgerId,
  approvalRequestId,
  label,
}: {
  payoutId: string;
  gate: PayoutGate;
  reason: (g: PayoutGate) => string | null;
  ledgerId: string;
  approvalRequestId: string;
  label: string;
}) {
  if (!gate.ok) {
    return (
      <div>
        <Button
          size="sm"
          variant="secondary"
          disabled
          aria-describedby={`export-reason-${payoutId}`}
        >
          {label}
        </Button>
        <ReasonNote id={`export-reason-${payoutId}`}>{reason(gate) ?? ''}</ReasonNote>
      </div>
    );
  }
  return (
    <CsvDownloadButton
      op="exportPayoutBatch"
      params={{ ledger_id: ledgerId, approval_request_id: approvalRequestId }}
      label={label}
      fallbackName="lot-versements.csv"
    />
  );
}
