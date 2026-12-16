'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { components } from '@cashless/contracts';
import { DataTable } from '@/components/data-table';
import { ObjectLabel } from '@/components/object-label';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { TagKeyCheckRuns } from './tag-key-checks';
import { TagKeyJobsTable } from './tag-key-jobs';
import { CreateKeyDialog, RequestOutcome, type RequestResult } from './tag-key-requests';
import { TAG_KEYS_MESSAGES, enumLabel } from './messages';

type TagKey = components['schemas']['TagKey'];
export const KEY_TONES: Record<string, BadgeTone> = {
  ACTIVE: 'ok',
  DECRYPT_ONLY: 'warn',
  RETIRED: 'neutral',
};

export function TagKeysList() {
  return (
    <RequireOperation op="listTagKeys">
      <Guarded />
    </RequireOperation>
  );
}

// Aucune requête sans prestataire rattaché à la session.
function Guarded() {
  const t = useT(TAG_KEYS_MESSAGES);
  const { operatorId } = useStaff();
  if (!operatorId) {
    return (
      <Banner tone="warn" className="mb-4">
        {t('noOperator')}
      </Banner>
    );
  }
  return <List operatorId={operatorId} />;
}

function List({ operatorId }: { operatorId: string }) {
  const t = useT(TAG_KEYS_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const [creating, setCreating] = useState(false);
  const [outcome, setOutcome] = useState<RequestResult | null>(null);
  const list = useCursorList<TagKey>('listTagKeys', { operator_id: operatorId });
  const none = t('none');
  return (
    <>
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          can('requestTagKey') ? (
            <Button
              type="button"
              onClick={() => {
                setOutcome(null);
                setCreating(true);
              }}
            >
              {t('action.create')}
            </Button>
          ) : undefined
        }
      />
      <RequestOutcome outcome={outcome} />
      {creating ? (
        <CreateKeyDialog
          operatorId={operatorId}
          onDone={(r) => {
            setOutcome(r);
            setCreating(false);
          }}
          onClose={() => setCreating(false)}
        />
      ) : null}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>{t('keys.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
          {list.loading && list.items.length === 0 ? (
            <p className="text-sm text-ink2">{tc('loading')}</p>
          ) : !list.error ? (
            <DataTable<TagKey>
              emptyText={t('keys.empty')}
              rows={list.items}
              rowKey={(k) => String(k.key_index)}
              columns={[
                {
                  key: 'index',
                  header: t('col.index'),
                  cell: (k) => (
                    <Link
                      className="text-ink underline"
                      href={`/${locale}/tag-keys/${k.key_index}`}
                    >
                      {k.key_index}
                    </Link>
                  ),
                },
                {
                  key: 'status',
                  header: t('col.status'),
                  cell: (k) => (
                    <Badge tone={KEY_TONES[k.status] ?? 'neutral'}>
                      {enumLabel(t, 'status', k.status)}
                    </Badge>
                  ),
                },
                {
                  key: 'scope',
                  header: t('col.scope'),
                  cell: (k) => enumLabel(t, 'scope', k.scope),
                },
                {
                  key: 'event',
                  header: t('col.event'),
                  cell: (k) =>
                    k.dedicated_event_id ? (
                      <ObjectLabel type="event" id={k.dedicated_event_id} />
                    ) : (
                      none
                    ),
                },
                {
                  key: 'ref',
                  header: t('col.ref'),
                  cell: (k) => <code>{k.kms_key_ref_suffix}</code>,
                },
                {
                  key: 'created',
                  header: t('col.created'),
                  cell: (k) => <DateTime iso={k.created_at} />,
                },
              ]}
            />
          ) : null}
          <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
        </CardContent>
      </Card>
      <JobsCard operatorId={operatorId} />
      <TagKeyCheckRuns operatorId={operatorId} />
    </>
  );
}

function JobsCard({ operatorId }: { operatorId: string }) {
  const t = useT(TAG_KEYS_MESSAGES);
  const tc = useCommonT();
  const jobs = useCursorList<components['schemas']['TagKeyJob']>('listTagKeyJobs', {
    operator_id: operatorId,
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('jobs.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        {jobs.error ? <ErrorBanner error={jobs.error} onRetry={jobs.reload} /> : null}
        {jobs.loading && jobs.items.length === 0 ? (
          <p className="text-sm text-ink2">{tc('loading')}</p>
        ) : !jobs.error ? (
          <TagKeyJobsTable jobs={jobs.items} />
        ) : null}
        <LoadMore hasMore={jobs.hasMore} onLoadMore={jobs.loadMore} loading={jobs.loading} />
      </CardContent>
    </Card>
  );
}
