'use client';
// SUP-08 : file des demandes d'annulation hors délai d'un événement. Le superviseur valide (écriture inverse, avec
// réauthentification) ou refuse (motif de 10 à 200 caractères) ; l'organisateur et le prestataire lisent seulement.
// La file se relit toutes les 5 s, suspendue quand l'onglet est caché. L'API reste seule juge (déjà décidée, vente
// déjà annulée, événement clos) et ses refus sont affichés dans le dialogue.
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { WriteDialog } from '@/components/write-dialog';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import type { CursorPage } from '@/lib/api/types';
import { formatMoney } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { SALE_REVERSAL_MESSAGES } from './messages';

type Request = components['schemas']['SaleReversalRequest'];
export const REQUESTS_REFRESH_MS = 5000;
const TICK_MS = 15000;
export const REFUSAL_MIN = 10;
export const REFUSAL_MAX = 200;
export const REQUEST_STATUSES = ['PENDING', 'VALIDATED', 'REFUSED'] as const;
const STATUS_TONES: Record<Request['status'], BadgeTone> = {
  PENDING: 'info',
  VALIDATED: 'ok',
  REFUSED: 'neutral',
};
/** Refus automatiques de l'API : le « motif » est alors un code, pas un texte saisi. */
const AUTO_REFUSALS = ['EVENT_CLOSED', 'ALREADY_REVERSED'] as const;

export function SaleReversalRequestsScreen({ eventId }: { eventId: string }) {
  return (
    <RequireOperation op="listEventSaleReversalRequests">
      <Screen eventId={eventId} />
    </RequireOperation>
  );
}

function Screen({ eventId }: { eventId: string }) {
  const t = useT(SALE_REVERSAL_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const qc = useQueryClient();
  const [status, setStatus] = useState<string>('');
  const [now, setNow] = useState(() => Date.now());
  const [validating, setValidating] = useState<Request | null>(null);
  const [refusing, setRefusing] = useState<Request | null>(null);
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(id);
  }, []);
  const q = useInfiniteQuery({
    queryKey: ['listEventSaleReversalRequests', eventId, status],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      bffGet<CursorPage<Request>>('listEventSaleReversalRequests', {
        event_id: eventId,
        status: status || undefined,
        cursor: pageParam,
        limit: 50,
      }),
    getNextPageParam: (last) => (last.has_more && last.next_cursor ? last.next_cursor : undefined),
    refetchInterval: REQUESTS_REFRESH_MS,
    refetchIntervalInBackground: false,
  });
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  const canDecide = can('validateSaleReversalRequest') && can('refuseSaleReversalRequest');
  const refresh = (): void => {
    void qc.invalidateQueries({ queryKey: ['listEventSaleReversalRequests'] });
  };
  const statusOptions = [
    { value: '', label: t('filter.all') },
    ...REQUEST_STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) })),
  ];
  const minutes = (r: Request): number =>
    Math.max(0, Math.floor((now - Date.parse(r.created_at)) / 60000));
  const vendorOf = (r: Request): string => r.vendor_display_name;

  return (
    <>
      <PageHeader
        title={t('title')}
        back={{ href: `/${locale}/events/${eventId}`, label: t('back') }}
      />
      <p className="mb-3 text-[15px] text-ink2">{t('live')}</p>
      {can('reversePayment') && can('listEventSales') ? (
        <p className="mb-3 text-sm">
          <Link className="underline" href={`/${locale}/sales?eventId=${eventId}`}>
            {t('toSales')}
          </Link>
        </p>
      ) : null}
      {canDecide ? null : (
        <Banner tone="info" className="mb-4">
          {t('readonly')}
        </Banner>
      )}
      {done ? (
        <Banner tone="success" className="mb-4" role="status">
          {done}
        </Banner>
      ) : null}
      <div className="mb-4 w-64">
        <Combobox
          id="sr-status"
          label={t('filter.status')}
          options={statusOptions}
          value={status}
          onChange={(v) => setStatus(v ?? '')}
          emptyText={t('combo.empty')}
        />
      </div>
      {q.error ? (
        <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />
      ) : q.isPending ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : (
        <>
          <DataTable<Request>
            emptyText={t('empty')}
            rows={rows}
            rowKey={(r) => r.request_id}
            columns={[
              {
                key: 'sale',
                header: t('col.sale'),
                cell: (r) => (
                  <>
                    <span title={r.transaction_id}>{r.transaction_id.slice(0, 8)}</span>
                    <div className="text-ink2">
                      {t('sale.recorded')} <DateTime iso={r.sale_recorded_at} />
                    </div>
                  </>
                ),
              },
              {
                key: 'vendor',
                header: t('col.vendor'),
                cell: (r) => (
                  <>
                    <div>{r.vendor_display_name}</div>
                    <div className="text-ink2">
                      <ObjectLabel type="device" id={r.device_id} />
                    </div>
                  </>
                ),
              },
              {
                key: 'amount',
                header: t('col.amount'),
                cell: (r) => <Money minor={r.amount} currency={r.currency} />,
              },
              {
                key: 'reason',
                header: t('col.reason'),
                cell: (r) => (
                  <>
                    <div>{t(`reason.${r.reason}`)}</div>
                    {r.note ? <div className="text-ink2">{t('note', { note: r.note })}</div> : null}
                    {r.refusal_reason ? (
                      <div className="text-ink2">
                        {(AUTO_REFUSALS as readonly string[]).includes(r.refusal_reason)
                          ? t(`refusal.${r.refusal_reason}`)
                          : t('refusal', { text: r.refusal_reason })}
                      </div>
                    ) : null}
                  </>
                ),
              },
              {
                key: 'wait',
                header: t('col.wait'),
                cell: (r) =>
                  r.status === 'PENDING' ? (
                    minutes(r) < 1 ? (
                      t('wait.now')
                    ) : (
                      t('wait.min', { min: minutes(r) })
                    )
                  ) : r.decided_at ? (
                    <>
                      {t('wait.decided')} <DateTime iso={r.decided_at} />
                      {r.decided_by_name ? (
                        <div className="text-ink2">
                          {t('decidedBy', { name: r.decided_by_name })}
                        </div>
                      ) : null}
                    </>
                  ) : null,
              },
              {
                key: 'status',
                header: t('col.status'),
                cell: (r) => (
                  <Badge tone={STATUS_TONES[r.status]} className="text-[15px]">
                    {t(`status.${r.status}`)}
                  </Badge>
                ),
              },
              {
                key: 'actions',
                header: t('col.actions'),
                cell: (r) =>
                  canDecide && r.status === 'PENDING' ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        className="min-h-[44px] text-[15px]"
                        onClick={() => {
                          setDone(null);
                          setValidating(r);
                        }}
                      >
                        {t('action.validate')}
                      </Button>
                      <Button
                        variant="secondary"
                        className="min-h-[44px] text-[15px]"
                        onClick={() => {
                          setDone(null);
                          setRefusing(r);
                        }}
                      >
                        {t('action.refuse')}
                      </Button>
                    </div>
                  ) : null,
              },
            ]}
          />
          <LoadMore
            hasMore={Boolean(q.hasNextPage)}
            onLoadMore={() => void q.fetchNextPage()}
            loading={q.isFetchingNextPage}
          />
        </>
      )}
      {validating ? (
        <WriteDialog<Request>
          title={t('validate.title')}
          summary={t('validate.summary', {
            amount: formatMoney(validating.amount, validating.currency, locale),
            vendor: vendorOf(validating),
          })}
          destructive
          confirmLabel={t('validate.confirm')}
          run={(idempotencyKey) =>
            bffPost<Request>(
              'validateSaleReversalRequest',
              { request_id: validating.request_id },
              undefined,
              { idempotencyKey },
            )
          }
          onDone={() => {
            setValidating(null);
            setDone(t('validate.done'));
            refresh();
          }}
          onClose={() => {
            setValidating(null);
            refresh(); // un refus de l'API (déjà décidée…) : relire la file pour montrer l'état réel
          }}
        />
      ) : null}
      {refusing ? (
        <WriteDialog<Request>
          title={t('refuse.title')}
          summary={t('refuse.summary')}
          reason={{
            label: t('refuse.label'),
            required: true,
            maxLength: REFUSAL_MAX,
            pointer: '/refusal_reason',
          }}
          destructive
          confirmLabel={t('refuse.confirm')}
          run={async (idempotencyKey, text) => {
            if (text.length < REFUSAL_MIN || text.length > REFUSAL_MAX) {
              // Contrôle local : aucun appel, même forme qu'un refus de l'API (erreur sous le champ).
              throw new ApiFailure({
                status: 422,
                code: 'VALIDATION_FAILED',
                fieldErrors: [{ pointer: '/refusal_reason', message: t('refuse.tooShort') }],
              });
            }
            return await bffPost<Request>(
              'refuseSaleReversalRequest',
              { request_id: refusing.request_id },
              { refusal_reason: text },
              { idempotencyKey },
            );
          }}
          onDone={() => {
            setRefusing(null);
            setDone(t('refuse.done'));
            refresh();
          }}
          onClose={() => {
            setRefusing(null);
            refresh();
          }}
        />
      ) : null}
    </>
  );
}
