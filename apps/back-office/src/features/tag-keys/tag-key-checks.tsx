'use client';
// Contrôles quotidiens des clés (OPE-08, FR-018) : lecture seule de `listTagKeyCheckRuns`. Date, résultat, écarts ;
// jamais de valeur de clé (le contrat n'en porte pas).
import type { components } from '@cashless/contracts';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { TAG_KEYS_MESSAGES, enumLabel } from './messages';

type Run = components['schemas']['TagKeyCheckRun'];
const RUN_TONES: Record<string, BadgeTone> = { OK: 'ok', MISMATCH: 'warn', ERROR: 'danger' };

export function TagKeyCheckRuns({ operatorId }: { operatorId: string }) {
  const { can } = useStaff();
  if (!can('listTagKeyCheckRuns')) return null;
  return <Runs operatorId={operatorId} />;
}

function Runs({ operatorId }: { operatorId: string }) {
  const t = useT(TAG_KEYS_MESSAGES);
  const tc = useCommonT();
  const runs = useCursorList<Run>('listTagKeyCheckRuns', { operator_id: operatorId });
  const none = t('none');
  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>{t('checks.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        {runs.error ? <ErrorBanner error={runs.error} onRetry={runs.reload} /> : null}
        {runs.loading && runs.items.length === 0 ? (
          <p className="text-sm text-ink2">{tc('loading')}</p>
        ) : !runs.error ? (
          <DataTable<Run>
            emptyText={t('checks.empty')}
            rows={runs.items}
            rowKey={(r) => r.run_id}
            columns={[
              {
                key: 'started',
                header: t('checks.col.started'),
                cell: (r) => <DateTime iso={r.started_at} />,
              },
              {
                key: 'status',
                header: t('checks.col.result'),
                cell: (r) => (
                  <Badge tone={RUN_TONES[r.status] ?? 'neutral'}>
                    {enumLabel(t, 'checkstatus', r.status)}
                  </Badge>
                ),
              },
              { key: 'sampled', header: t('checks.col.sampled'), cell: (r) => r.sampled },
              {
                key: 'mismatches',
                header: t('checks.col.mismatches'),
                cell: (r) => r.mismatches,
              },
              { key: 'detail', header: t('checks.col.detail'), cell: (r) => r.detail ?? none },
            ]}
          />
        ) : null}
        <LoadMore hasMore={runs.hasMore} onLoadMore={runs.loadMore} loading={runs.loading} />
      </CardContent>
    </Card>
  );
}
