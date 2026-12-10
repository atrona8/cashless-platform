'use client';
// OPE-14 : portefeuilles de l'application bloqués par une contestation de paiement. Le déblocage passe par une demande
// à deux administrateurs du prestataire (`requestWalletUnblock`, réauthentification) ; rien n'est débloqué ici.
// Le contrat ne filtre pas : les filtres événement et cause portent sur les pages chargées.
import Link from 'next/link';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { WriteDialog } from '@/components/write-dialog';
import { bffPost } from '@/lib/api/bff-client';
import type { BffOperationId } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { formatMoney } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { BLOCKED_WALLETS_MESSAGES } from './messages';

type Wallet = components['schemas']['BlockedAppWallet'];
type Approval = components['schemas']['ApprovalRequest'];
export const WALLET_CAUSES: readonly Wallet['cause'][] = ['CHARGEBACK', 'CHARGEBACK_AND_OTHER'];
// Gabarit de relais : `requestWalletUnblock` est au contrat mais pas encore dans le relais BFF de WP01
// (`operations.ts`, `BffOperationId`) ; le relais répond 404 tant qu'elle n'y est pas (voir le rapport du lot).
const REQUEST_UNBLOCK = 'requestWalletUnblock' as BffOperationId;

export function BlockedWalletsScreen() {
  return (
    <RequireOperation op="listBlockedAppWallets">
      <Screen />
    </RequireOperation>
  );
}

function Screen() {
  const t = useT(BLOCKED_WALLETS_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can, operatorId } = useStaff();
  const qc = useQueryClient();
  const list = useCursorList<Wallet>('listBlockedAppWallets', {
    operator_id: operatorId || undefined,
  });
  const [eventId, setEventId] = useState('');
  const [cause, setCause] = useState('');
  const [target, setTarget] = useState<Wallet | null>(null);
  const [sent, setSent] = useState<Approval | null>(null);
  const all = { value: '', label: t('filter.all') };
  const eventOptions = [
    all,
    ...Array.from(new Set(list.items.map((w) => w.event_id))).map((id) => ({
      value: id,
      label: id.slice(0, 8),
    })),
  ];
  const causeOptions = [all, ...WALLET_CAUSES.map((c) => ({ value: c, label: t(`cause.${c}`) }))];
  const rows = list.items.filter(
    (w) => (!eventId || w.event_id === eventId) && (!cause || w.cause === cause),
  );
  const canRequest = can('requestWalletUnblock');

  return (
    <>
      <PageHeader title={t('title')} />
      <Banner tone="info" className="mb-4">
        {t('intro')}
      </Banner>
      {sent ? (
        <Banner tone="success" className="mb-4" role="status">
          {t('request.done')}{' '}
          <Link
            className="font-semibold underline"
            href={`/${locale}/approvals/${sent.approval_request_id}`}
          >
            {t('request.done.link')}
          </Link>
        </Banner>
      ) : null}
      <div className="mb-2 flex flex-wrap items-end gap-4">
        <div className="w-64">
          <Combobox
            id="bw-event"
            label={t('filter.event')}
            options={eventOptions}
            value={eventId}
            onChange={(v) => setEventId(v ?? '')}
            emptyText={t('combo.empty')}
          />
        </div>
        <div className="w-64">
          <Combobox
            id="bw-cause"
            label={t('filter.cause')}
            options={causeOptions}
            value={cause}
            onChange={(v) => setCause(v ?? '')}
            emptyText={t('combo.empty')}
          />
        </div>
      </div>
      {eventId || cause ? <p className="mb-3 text-xs text-ink3">{t('filter.note')}</p> : null}
      {list.error ? (
        <ErrorBanner error={list.error} onRetry={list.reload} />
      ) : list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : (
        <>
          <DataTable<Wallet>
            emptyText={t('empty')}
            rows={rows}
            rowKey={(w) => w.wallet_id}
            columns={[
              {
                key: 'wallet',
                header: t('col.wallet'),
                cell: (w) => <span title={w.wallet_id}>{w.wallet_id.slice(0, 8)}</span>,
              },
              {
                key: 'event',
                header: t('col.event'),
                cell: (w) => <ObjectLabel type="event" id={w.event_id} />,
              },
              {
                key: 'blocked',
                header: t('col.blockedAt'),
                cell: (w) => <DateTime iso={w.blocked_at} />,
              },
              { key: 'cause', header: t('col.cause'), cell: (w) => t(`cause.${w.cause}`) },
              {
                key: 'chargebacks',
                header: t('col.chargebacks'),
                cell: (w) =>
                  t('chargebacks', {
                    count: w.chargeback_count,
                    amount: formatMoney(w.chargeback_amount, w.currency, locale),
                  }),
              },
              {
                key: 'state',
                header: t('col.state'),
                cell: (w) =>
                  w.pending_request_id ? (
                    <>
                      <div>{t('state.pending')}</div>
                      <Link
                        className="font-semibold underline"
                        href={`/${locale}/approvals/${w.pending_request_id}`}
                      >
                        {t('state.pending.link')}
                      </Link>
                    </>
                  ) : !w.unblockable ? (
                    <span className="text-ink2">{t('state.notUnblockable')}</span>
                  ) : canRequest ? (
                    <Button
                      className="min-h-[44px] text-[15px]"
                      onClick={() => {
                        setSent(null);
                        setTarget(w);
                      }}
                    >
                      {t('action.request')}
                    </Button>
                  ) : (
                    <span className="text-ink2">{t('state.readonly')}</span>
                  ),
              },
            ]}
          />
          <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
        </>
      )}
      {target ? (
        <WriteDialog<Approval>
          title={t('request.title')}
          summary={
            <>
              <div>{t('request.summary')}</div>
              <div className="mt-2 text-ink">
                <span title={target.wallet_id}>{target.wallet_id.slice(0, 8)}</span> ·{' '}
                <Money minor={target.chargeback_amount} currency={target.currency} />
              </div>
            </>
          }
          confirmLabel={t('request.confirm')}
          run={(idempotencyKey) =>
            bffPost<Approval>(
              REQUEST_UNBLOCK,
              { wallet_id: target.wallet_id },
              {},
              { idempotencyKey },
            )
          }
          onDone={(approval) => {
            setTarget(null);
            setSent(approval);
            void qc.invalidateQueries({ queryKey: ['listBlockedAppWallets'] });
          }}
          onClose={() => {
            setTarget(null);
            void qc.invalidateQueries({ queryKey: ['listBlockedAppWallets'] });
          }}
        />
      ) : null}
    </>
  );
}
