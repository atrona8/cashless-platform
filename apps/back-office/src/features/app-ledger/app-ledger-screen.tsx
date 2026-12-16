'use client';
// OPE-12 : grand livre partiel de l'application cliente, en lecture seule. Aucun bouton d'action,
// aucun total n'est calculé ici ; le numéro est affiché tel que l'API le masque.
import { useQuery } from '@tanstack/react-query';
import { PaymentMethodBadge } from '@/components/payment-method-badge';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyFigures, type KeyFigure } from '@/components/ui/key-figures';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { APP_LEDGER_MESSAGES } from './messages';

type Ledger = Ok<'getOperatorAppLedger'>;
type ByEvent = Ledger['by_event'][number];
type RefundItem = Ledger['to_refund']['items'][number];

export function AppLedgerScreen() {
  return (
    <RequireOperation op="getOperatorAppLedger">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(APP_LEDGER_MESSAGES);
  const tc = useCommonT();
  const { operatorId } = useStaff();
  const q = useQuery({
    queryKey: ['getOperatorAppLedger', operatorId],
    queryFn: () => bffGet<Ledger>('getOperatorAppLedger', { operator_id: operatorId }),
  });
  return (
    <>
      <PageHeader title={t('title')} />
      <Banner tone="info" className="mb-4">
        {t('actions.later')}
      </Banner>
      {q.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.data ? <Loaded l={q.data} /> : null}
    </>
  );
}

function Loaded({ l }: { l: Ledger }) {
  const t = useT(APP_LEDGER_MESSAGES);
  const locale = useLocale();
  const figures: KeyFigure[] = [
    { label: t('mode.label'), value: <ModeValue mode={l.customer_app_mode} /> },
    ...l.by_method.map((m) => ({
      label: t('fig.method', { method: t(`method.${m.method}`), currency: m.currency }),
      value: <Money figures minor={m.succeeded_amount} currency={m.currency} />,
      hint: t('fig.method.hint', { count: m.count }),
    })),
    {
      label: t('fig.refund'),
      value:
        l.to_refund.total.length === 0 ? (
          <span className="text-base font-normal text-ink2">{t('fig.refund.none')}</span>
        ) : (
          <ul>
            {l.to_refund.total.map((x) => (
              <li key={x.currency}>
                <Money figures minor={x.amount} currency={x.currency} />
              </li>
            ))}
          </ul>
        ),
      hint: t('fig.refund.hint', { count: l.to_refund.count }),
    },
  ];
  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-ink2">
        {t('subtitle', { date: formatDateTime(l.generated_at, undefined, locale) })}
      </p>
      <KeyFigures items={figures} />
      <Card>
        <CardHeader>
          <CardTitle>{t('events.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable<ByEvent>
            emptyText={t('events.empty')}
            rows={l.by_event}
            rowKey={(e) => `${e.event_id}-${e.currency}`}
            columns={[
              {
                key: 'event',
                header: t('col.event'),
                cell: (e) => <ObjectLabel type="event" id={e.event_id} name={e.name} />,
              },
              { key: 'status', header: t('col.status'), cell: (e) => e.status },
              {
                key: 'ok',
                header: t('col.succeeded'),
                cell: (e) => <Money minor={e.succeeded_amount} currency={e.currency} />,
              },
              {
                key: 'pending',
                header: t('col.pending'),
                cell: (e) => <Money minor={e.pending_amount} currency={e.currency} />,
              },
            ]}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t('refund.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable<RefundItem>
            emptyText={t('refund.empty')}
            rows={l.to_refund.items}
            rowKey={(r) => r.anomaly_id}
            columns={[
              {
                key: 'event',
                header: t('col.event'),
                cell: (r) => <ObjectLabel type="event" id={r.event_id} />,
              },
              {
                key: 'method',
                header: t('col.method'),
                cell: (r) => <PaymentMethodBadge kind={r.method} label={t(`method.${r.method}`)} />,
              },
              {
                key: 'amount',
                header: t('col.amount'),
                cell: (r) => <Money minor={r.amount} currency={r.currency} />,
              },
              {
                key: 'at',
                header: t('col.confirmedAt'),
                cell: (r) => formatDateTime(r.confirmed_at, undefined, locale),
              },
              { key: 'phone', header: t('col.phone'), cell: (r) => r.phone_masked ?? '—' },
              { key: 'reason', header: t('col.reason'), cell: (r) => r.failure_reason ?? '—' },
            ]}
          />
          {l.to_refund.count > l.to_refund.items.length ? (
            <p className="mt-3 text-sm text-ink2">
              {t('refund.more', { shown: l.to_refund.items.length, count: l.to_refund.count })}
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

function ModeValue({ mode }: { mode: Ledger['customer_app_mode'] }) {
  const t = useT(APP_LEDGER_MESSAGES);
  return <span className="text-base font-normal">{t(`mode.${mode}`)}</span>;
}
