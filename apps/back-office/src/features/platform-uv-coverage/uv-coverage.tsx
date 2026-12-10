'use client';
// Couverture des UV (mission J, ADR-313) : lecture seule ; converti, émis, dû et écart sont rendus tels que l'API
// les donne, rien n'est recalculé ici. Un écart non nul est signalé par une icône et un texte, jamais par la couleur seule.
import { useQuery } from '@tanstack/react-query';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { ObjectLabel } from '@/components/object-label';
import { PaymentMethodBadge } from '@/components/payment-method-badge';
import { Banner } from '@/components/ui/banner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { RequireOperation } from '@/components/require-operation';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useT } from '@/lib/i18n';
import { UV_COVERAGE_MESSAGES } from './messages';

type Coverage = Ok<'listIssuanceCoverage'>;
type Row = Coverage['items'][number];

export function UvCoverage() {
  return (
    <RequireOperation op="listIssuanceCoverage">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(UV_COVERAGE_MESSAGES);
  const tc = useCommonT();
  const q = useQuery({
    queryKey: ['listIssuanceCoverage'],
    queryFn: () => bffGet<Coverage>('listIssuanceCoverage', {}),
  });
  return (
    <section aria-label={t('title')} className="mt-6" data-testid="uv-coverage">
      <h2 className="mb-3 text-[15px] font-semibold">{t('title')}</h2>
      {q.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.data ? <Loaded items={q.data.items} /> : null}
    </section>
  );
}

function Loaded({ items }: { items: Row[] }) {
  const t = useT(UV_COVERAGE_MESSAGES);
  const tc = useCommonT();
  const gaps = items.filter((r) => r.gap !== 0).length;
  return (
    <div className="flex flex-col gap-4">
      <Banner tone="info">
        <span className="flex flex-wrap items-center gap-2">
          <PaymentMethodBadge kind="UV" label={`${tc('payment.UV')} (${tc('uv.rate')})`} />
          <span>{t('note')}</span>
        </span>
      </Banner>
      {gaps > 0 ? <Banner tone="danger">{t('summary.alert', { count: gaps })}</Banner> : null}
      <Card>
        <CardHeader>
          <CardTitle>{t('subtitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable<Row>
            emptyText={t('empty')}
            rows={items}
            rowKey={(r) => r.ledger_id}
            columns={[
              {
                key: 'event',
                header: t('col.event'),
                cell: (r) => <ObjectLabel type="event" id={r.event_id} />,
              },
              {
                key: 'ledger',
                header: t('col.ledger'),
                cell: (r) => <code title={r.ledger_id}>{r.ledger_id.slice(0, 8)}</code>,
              },
              { key: 'currency', header: t('col.currency'), cell: (r) => r.currency },
              {
                key: 'converted',
                header: t('col.converted'),
                cell: (r) => <Money minor={r.converted} currency={r.currency} />,
              },
              {
                key: 'issued',
                header: t('col.issued'),
                cell: (r) => <Money minor={r.issued} currency={r.currency} />,
              },
              {
                key: 'walletsPaid',
                header: t('col.walletsPaid'),
                cell: (r) => <Money minor={r.wallets_paid} currency={r.currency} />,
              },
              {
                key: 'gap',
                header: t('col.gap'),
                cell: (r) =>
                  r.gap !== 0 ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-red">
                      <Icon name="triangle-alert" size={14} />
                      <Money minor={r.gap} currency={r.currency} />
                      <span>{t('gap.alert')}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Icon name="check" size={14} />
                      <Money minor={r.gap} currency={r.currency} />
                      <span>{t('gap.none')}</span>
                    </span>
                  ),
              },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}
