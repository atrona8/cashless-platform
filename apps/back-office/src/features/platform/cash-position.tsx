'use client';
// Trésorerie de la plateforme (PLT-01) : le total et les comptes sont rendus tels que l'API les donne, aucun
// chiffre n'est calculé ici.
import { AccountLabel } from '@/features/accounts/account-label';
import { useQuery } from '@tanstack/react-query';
import { DataTable } from '@/components/data-table';
import { ObjectLabel } from '@/components/object-label';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { PaymentMethodBadge } from '@/components/payment-method-badge';
import { Banner } from '@/components/ui/banner';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyFigures } from '@/components/ui/key-figures';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useT } from '@/lib/i18n';
import { PLATFORM_MESSAGES } from './messages';

type Position = Ok<'getPlatformCashPosition'>;
type CashEvent = Position['events'][number];

export function CashPosition() {
  return (
    <RequireOperation op="getPlatformCashPosition">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(PLATFORM_MESSAGES);
  const tc = useCommonT();
  const q = useQuery({
    queryKey: ['getPlatformCashPosition'],
    queryFn: () => bffGet<Position>('getPlatformCashPosition', {}),
  });
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      {q.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.data ? <Loaded position={q.data} /> : null}
    </>
  );
}

function Loaded({ position }: { position: Position }) {
  const t = useT(PLATFORM_MESSAGES);
  const tc = useCommonT();
  return (
    <div className="flex flex-col gap-6">
      <Banner tone="info">
        <span className="flex flex-wrap items-center gap-2">
          <PaymentMethodBadge kind="UV" label={`${tc('payment.UV')} (${tc('uv.rate')})`} />
          <span>{t('uv.note')}</span>
        </span>
      </Banner>
      <KeyFigures
        items={[
          {
            label: t('total'),
            value: <Money figures minor={position.total} currency={position.currency} />,
            hint: t('total.hint', { currency: position.currency }),
          },
        ]}
      />
      <Card>
        <CardHeader>
          <CardTitle>{t('events.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable<CashEvent>
            emptyText={t('events.empty')}
            rows={position.events}
            rowKey={(e) => e.event_id}
            columns={[
              {
                key: 'event',
                header: t('col.event'),
                cell: (e) => <ObjectLabel type="event" id={e.event_id} />,
              },
              {
                key: 'operator',
                header: t('col.operator'),
                cell: (e) => <ObjectLabel type="operator" id={e.operator_id} />,
              },
              {
                key: 'accounts',
                header: t('col.accounts'),
                cell: (e) => (
                  <ul>
                    {e.accounts.map((a) => (
                      <li key={a.account_code}>
                        <AccountLabel value={a.account_code} /> :{' '}
                        <Money minor={a.balance} currency={position.currency} />
                      </li>
                    ))}
                  </ul>
                ),
              },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}
