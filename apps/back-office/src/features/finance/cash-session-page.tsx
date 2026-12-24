'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ObjectLabel } from '@/components/object-label';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { ReauthPrompt } from '@/components/reauth-prompt';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import { useWrite } from '@/lib/api/use-write';
import { messageForFailure } from '@/lib/errors';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { COHERENCE_MESSAGES } from '@/features/coherence/messages';
import { ReasonNote } from '@/features/coherence/reason-note';
import { CashCountForm } from './cash-count-form';
import { financeMessages } from './messages';
import { OtherLines } from './other-lines';
import { useFinanceEvent } from './use-finance-event';

export function CashSessionPage({
  eventId,
  cashSessionId,
}: {
  eventId: string;
  cashSessionId: string;
}) {
  return (
    <RequireOperation op="getCashSession">
      <Detail eventId={eventId} cashSessionId={cashSessionId} />
    </RequireOperation>
  );
}

function Detail({ eventId, cashSessionId }: { eventId: string; cashSessionId: string }) {
  const t = useT(financeMessages);
  const locale = useLocale();
  const event = useFinanceEvent(eventId);
  const q = useQuery({
    queryKey: ['getCashSession', cashSessionId],
    queryFn: () =>
      bffGet<Ok<'getCashSession'>>('getCashSession', { cash_session_id: cashSessionId }),
  });
  const tc = useCommonT();
  const { can, profile, roles } = useStaff();
  const tg = useT(COHERENCE_MESSAGES);
  const [closed, setClosed] = useState<Ok<'closeCashSession'> | null>(null);
  const [confirming, setConfirming] = useState(false);
  // Fermeture sans aucune saisie : le comptage a déjà été fait ; l'API rend théorique et écart.
  const close = useWrite(
    (idempotencyKey) =>
      bffPost<Ok<'closeCashSession'>>(
        'closeCashSession',
        { cash_session_id: cashSessionId },
        undefined,
        { idempotencyKey },
      ),
    {
      onSuccess: (r) => {
        setClosed(r);
        setConfirming(false);
      },
    },
  );
  const failure = close.state.failure;
  const open = q.data?.status === 'OPEN' && closed === null;
  // ADR-422 : le comptage ne se fait ici que si le terminal de la session est révoqué. L'API juge de nouveau.
  const canCount = roles.has('SUPERVISOR') && can('countCashSession');
  const deviceId = q.data?.device_id;
  const device = useQuery({
    queryKey: ['getDevice', deviceId],
    queryFn: () => bffGet<Ok<'getDevice'>>('getDevice', { device_id: deviceId! }),
    enabled: open && canCount && Boolean(deviceId),
  });
  const revoked = open && canCount && device.data?.status === 'REVOKED';
  const error = q.error ?? event.error;
  const s = closed ?? q.data;
  const ev = event.data;
  const none = t('cash.none');
  const money = (v: number | null | undefined) =>
    v === null || v === undefined || !ev ? none : <Money minor={v} currency={ev.currency} />;
  const date = (iso: string | null | undefined) =>
    iso && ev ? <DateTime iso={iso} timeZone={ev.timezone} /> : none;

  return (
    <div>
      <PageHeader
        title={t('cash.detail.title')}
        back={{ href: `/${locale}/finance/${eventId}?tab=cash`, label: t('cash.detail.back') }}
      />
      {error ? <ErrorBanner error={error} onRetry={() => void q.refetch()} /> : null}
      {s && ev ? (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>{t('cash.detail.card')}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm [&>dt]:text-ink2 [&>dd]:tabular-nums">
              <dt>{t('cash.status')}</dt>
              <dd>{t(`cash.status.${s.status}`)}</dd>
              <dt>{t('cash.device')}</dt>
              <dd>{s.device_id ? <ObjectLabel type="device" id={s.device_id} /> : none}</dd>
              <dt>{t('cash.opened')}</dt>
              <dd>{date(s.opened_at)}</dd>
              <dt>{t('cash.detail.openedBy')}</dt>
              <dd>{s.opened_by ? <ObjectLabel type="user" id={s.opened_by} /> : none}</dd>
              <dt>{t('cash.detail.closedAt')}</dt>
              <dd>{date(s.closed_at)}</dd>
              <dt>{t('cash.detail.closedBy')}</dt>
              <dd>{s.closed_by ? <ObjectLabel type="user" id={s.closed_by} /> : none}</dd>
              <dt>{t('cash.counted')}</dt>
              <dd>{money(s.counted_amount)}</dd>
              <dt>{t('cash.expected')}</dt>
              <dd>{money(s.expected_amount)}</dd>
              <dt>{t('cash.difference')}</dt>
              <dd>
                {s.difference === null || s.difference === undefined ? (
                  none
                ) : s.difference !== 0 ? (
                  <Badge tone="danger">{money(s.difference)}</Badge>
                ) : (
                  money(0)
                )}
              </dd>
              <dt>{t('cash.anomaly')}</dt>
              <dd>
                {s.cash_diff_anomaly_id ? (
                  <Link
                    className="text-ink underline"
                    href={`/${locale}/anomalies?eventId=${eventId}`}
                  >
                    {t('cash.anomalyLink')}
                  </Link>
                ) : (
                  none
                )}
              </dd>
              <dt>{t('cash.detail.closeTransaction')}</dt>
              <dd>{s.cash_close_transaction_id ?? none}</dd>
              <dt>{t('cash.detail.lastCount')}</dt>
              <dd>
                {s.last_count ? (
                  <>
                    {money(s.last_count.counted_amount)} · {date(s.last_count.counted_at)}
                  </>
                ) : (
                  t('cash.detail.noCount')
                )}
              </dd>
            </dl>
          </CardContent>
        </Card>
      ) : null}
      {s && ev ? (
        <OtherLines lines={s.other_lines} closed={s.status === 'CLOSED'} currency={ev.currency} />
      ) : null}
      {device.error && open ? (
        <ErrorBanner error={device.error} onRetry={() => void device.refetch()} />
      ) : null}
      {revoked && ev ? (
        <CashCountForm
          cashSessionId={cashSessionId}
          currency={ev.currency}
          onCounted={() => void q.refetch()}
        />
      ) : null}
      {s && ev && s.status === 'OPEN' && s.last_count && can('closeCashSession') ? (
        <div className="mt-4 max-w-2xl space-y-3">
          {confirming ? (
            <Banner tone="info">
              <p className="mb-2">{t('cash.close.confirm')}</p>
              <div className="flex gap-2">
                <Button disabled={close.state.pending} onClick={() => void close.submit()}>
                  {close.state.pending ? t('cash.close.sending') : t('cash.close.confirmButton')}
                </Button>
                <Button
                  variant="ghost"
                  disabled={close.state.pending}
                  onClick={() => setConfirming(false)}
                >
                  {t('cash.close.cancel')}
                </Button>
              </div>
            </Banner>
          ) : (
            <div>
              {/* L'API refuse la clôture à qui a fait un comptage de la session (403) : la raison est affichée. */}
              <Button
                disabled={s.last_count.counted_by === profile.user_id}
                aria-describedby={
                  s.last_count.counted_by === profile.user_id ? 'cash-close-reason' : undefined
                }
                onClick={() => setConfirming(true)}
              >
                {t('cash.close.button')}
              </Button>
              {s.last_count.counted_by === profile.user_id ? (
                <ReasonNote id="cash-close-reason" className="mt-1">
                  {tg('cash.close.counter')}
                </ReasonNote>
              ) : null}
            </div>
          )}
          {close.state.needsReauth ? (
            <ReauthPrompt onReauthenticate={close.reauthenticate} />
          ) : null}
          {failure && !close.state.needsReauth ? (
            <Banner tone={failure.status === 409 || failure.status === 403 ? 'warn' : 'danger'}>
              {failure.code === 'OTHER_COUNT_MISSING'
                ? t('cash.close.otherCountMissing')
                : failure.status === 409
                  ? t('cash.close.conflict')
                  : failure.status === 403
                    ? t('cash.close.forbidden')
                    : messageForFailure(failure, tc)}
            </Banner>
          ) : null}
        </div>
      ) : null}
      {s && s.status === 'OPEN' && !s.last_count && !revoked && can('closeCashSession') ? (
        <Banner tone="info" className="mt-4 max-w-2xl">
          {t('cash.close.notCounted')}
        </Banner>
      ) : null}
      {closed ? (
        <Banner tone="success" className="mt-4 max-w-2xl" role="status">
          {t('cash.close.done')}
        </Banner>
      ) : null}
    </div>
  );
}
