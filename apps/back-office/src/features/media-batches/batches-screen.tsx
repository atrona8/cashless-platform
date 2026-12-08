'use client';
// ORG-13 : lots de bracelets du prestataire (lecture pour les rôles de `listMediaBatches`) et création
// (`createMediaBatch`, organisateur seulement : le bouton suit `x-roles`, l'API reste juge).
import Link from 'next/link';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { components } from '@cashless/contracts';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { BatchCreateDialog } from './batch-create-dialog';
import { BATCH_MESSAGES, enumLabel } from './messages';
import { BATCH_STATUSES, batchTone } from './transitions';

type Batch = components['schemas']['MediaBatch'];

export function BatchesScreen() {
  return (
    <RequireOperation op="listMediaBatches">
      <Screen />
    </RequireOperation>
  );
}

function Screen() {
  const t = useT(BATCH_MESSAGES);
  const { operatorId, can } = useStaff();
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(false);
  const [status, setStatus] = useState('');
  return (
    <>
      <PageHeader
        title={t('title')}
        actions={
          can('createMediaBatch') && operatorId !== '' ? (
            <Button onClick={() => setCreating(true)}>{t('create.open')}</Button>
          ) : undefined
        }
      />
      {created ? (
        <Banner tone="success" className="mb-3">
          {t('create.done')}
        </Banner>
      ) : null}
      <div className="mb-4">
        <Label htmlFor="batch-status">{t('filter.status')}</Label>
        <select
          id="batch-status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-9 rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
        >
          <option value="">{t('filter.all')}</option>
          {BATCH_STATUSES.map((s) => (
            <option key={s} value={s}>
              {enumLabel(t, 'status', s)}
            </option>
          ))}
        </select>
      </div>
      {operatorId === '' ? (
        <Banner tone="info">{t('noOperator')}</Banner>
      ) : (
        <Rows operatorId={operatorId} status={status} />
      )}
      {creating ? (
        <BatchCreateDialog
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreated(true);
            setCreating(false);
          }}
        />
      ) : null}
    </>
  );
}

function Rows({ operatorId, status }: { operatorId: string; status: string }) {
  const t = useT(BATCH_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const list = useCursorList<Batch>('listMediaBatches', {
    operator_id: operatorId,
    status: status || undefined,
  });
  return (
    <>
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Batch>
          emptyText={t('empty')}
          rows={list.items}
          rowKey={(b) => b.batch_id}
          columns={[
            {
              key: 'id',
              header: t('col.batch'),
              cell: (b) => (
                <Link
                  className="font-semibold text-ink underline"
                  href={`/${locale}/media/batches/${b.batch_id}`}
                >
                  <ObjectLabel type="media_batch" id={b.batch_id} name={b.print_order_ref ?? ''} />
                </Link>
              ),
            },
            { key: 'kind', header: t('col.kind'), cell: (b) => enumLabel(t, 'kind', b.kind) },
            {
              key: 'status',
              header: t('col.status'),
              cell: (b) => (
                <Badge tone={batchTone(b.status)}>{enumLabel(t, 'status', b.status)}</Badge>
              ),
            },
            {
              key: 'quantity',
              header: t('col.quantity'),
              cell: (b) => <span className="tabular-nums">{b.quantity}</span>,
            },
            {
              key: 'event',
              header: t('col.event'),
              cell: (b) => (b.event_id ? <ObjectLabel type="event" id={b.event_id} /> : t('none')),
            },
            {
              key: 'created',
              header: t('col.created'),
              cell: (b) => <DateTime iso={b.created_at} />,
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
    </>
  );
}
