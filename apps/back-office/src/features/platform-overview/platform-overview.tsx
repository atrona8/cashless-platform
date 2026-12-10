'use client';
// PLT-01 : tuiles de la vue plateforme (approbations en attente, anomalies ouvertes, événements en clôture, redevance
// par statut et devise). Tous les chiffres viennent de l'API (`getPlatformOverview`), aucun n'est recalculé ici ;
// `truncated` est expliqué, jamais masqué.
import { useQuery } from '@tanstack/react-query';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { Banner } from '@/components/ui/banner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyFigures } from '@/components/ui/key-figures';
import { APPROVALS_MESSAGES, enumLabel } from '@/features/approvals/messages';
import { anomaliesMessages } from '@/features/anomalies/messages';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { PLATFORM_OVERVIEW_MESSAGES } from './messages';

type Overview = Ok<'getPlatformOverview'>;
type RoyaltyRow = Overview['royalty'][number];

export function PlatformOverviewTiles() {
  const { can } = useStaff();
  if (!can('getPlatformOverview')) return null;
  return <Body />;
}

function Body() {
  const t = useT(PLATFORM_OVERVIEW_MESSAGES);
  const tc = useCommonT();
  const q = useQuery({
    queryKey: ['getPlatformOverview'],
    queryFn: () => bffGet<Overview>('getPlatformOverview', {}),
  });
  return (
    <section aria-label={t('title')} className="mb-6" data-testid="platform-overview">
      <h2 className="mb-3 text-[15px] font-semibold">{t('title')}</h2>
      {q.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.data ? <Loaded overview={q.data} /> : null}
    </section>
  );
}

function Breakdown({
  title,
  rows,
}: {
  title: string;
  rows: ReadonlyArray<{ label: string; count: number }>;
}) {
  const t = useT(PLATFORM_OVERVIEW_MESSAGES);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-ink2">{t('none')}</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {rows.map((r) => (
              <li key={r.label} className="flex justify-between gap-4">
                <span>{r.label}</span>
                <span className="tabular-nums font-semibold">{r.count}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function Loaded({ overview }: { overview: Overview }) {
  const t = useT(PLATFORM_OVERVIEW_MESSAGES);
  const locale = useLocale();
  const ta = useT(APPROVALS_MESSAGES);
  const tk = useT(anomaliesMessages);
  const kindLabel = (k: string): string => {
    const key = `kind.${k}`;
    const text = tk(key);
    return text === key ? k : text;
  };
  return (
    <div className="flex flex-col gap-4">
      {overview.truncated ? (
        <Banner tone="warn" role="status">
          {t('truncated', { total: overview.operators_total })}
        </Banner>
      ) : null}
      <KeyFigures
        items={[
          { label: t('tile.approvals'), value: overview.pending_approvals.count },
          { label: t('tile.anomalies'), value: overview.open_anomalies.count },
          { label: t('tile.closing'), value: overview.closing_events.count },
          { label: t('tile.operators'), value: overview.operators_total },
        ]}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Breakdown
          title={t('approvals.byAction')}
          rows={overview.pending_approvals.by_action.map((a) => ({
            label: enumLabel(ta, 'action', a.action),
            count: a.count,
          }))}
        />
        <Breakdown
          title={t('anomalies.byKind')}
          rows={overview.open_anomalies.by_kind.map((a) => ({
            label: kindLabel(a.kind),
            count: a.count,
          }))}
        />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{t('royalty.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable<RoyaltyRow>
            emptyText={t('royalty.empty')}
            rows={overview.royalty}
            rowKey={(r) => `${r.status}|${r.currency}`}
            columns={[
              {
                key: 'status',
                header: t('col.status'),
                cell: (r) => enumLabel(t, 'status', r.status),
              },
              { key: 'currency', header: t('col.currency'), cell: (r) => r.currency },
              { key: 'count', header: t('col.count'), cell: (r) => r.count },
              {
                key: 'amount',
                header: t('col.amount'),
                cell: (r) => <Money minor={r.amount_ttc} currency={r.currency} />,
              },
            ]}
          />
        </CardContent>
      </Card>
      <p className="text-xs text-ink3">
        {t('computedAt', { date: formatDateTime(overview.computed_at, undefined, locale) })}
      </p>
    </div>
  );
}
