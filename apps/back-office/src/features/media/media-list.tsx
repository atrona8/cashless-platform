'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Uv } from '@/components/uv';
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { components } from '@cashless/contracts';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { MEDIA_MESSAGES, enumLabel } from './messages';
import { MEDIA_STATUSES, statusTone } from './status';
import { ObjectLabel } from '@/components/object-label';

type Media = components['schemas']['MediaAdmin'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function MediaList() {
  return (
    <RequireOperation op="listMedia">
      <Filters />
    </RequireOperation>
  );
}

function Filters() {
  const t = useT(MEDIA_MESSAGES);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { operatorId } = useStaff();
  const batch = params?.get('batch_id') ?? '';
  const statusParam = params?.get('status') ?? '';
  const status = (MEDIA_STATUSES as readonly string[]).includes(statusParam) ? statusParam : '';
  const [typed, setTyped] = useState(batch);
  const [pick, setPick] = useState(status);
  const [invalid, setInvalid] = useState(false);
  const validBatch = UUID.test(batch) ? batch : '';

  function apply(e: FormEvent): void {
    e.preventDefault();
    const v = typed.trim();
    if (v !== '' && !UUID.test(v)) {
      setInvalid(true); // aucun appel avant un identifiant bien formé
      return;
    }
    setInvalid(false);
    const qs = new URLSearchParams();
    if (v) qs.set('batch_id', v);
    if (pick) qs.set('status', pick);
    const s = qs.toString();
    router.replace(`${pathname}${s ? `?${s}` : ''}`);
  }

  return (
    <>
      <PageHeader title={t('title')} />
      <form className="mb-4 flex flex-wrap items-end gap-3" onSubmit={apply}>
        <div>
          <Label htmlFor="media-batch">{t('filter.batch')}</Label>
          <Input
            id="media-batch"
            value={typed}
            aria-invalid={invalid}
            onChange={(e) => setTyped(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="media-status">{t('filter.status')}</Label>
          <select
            id="media-status"
            value={pick}
            onChange={(e) => setPick(e.target.value)}
            className="h-9 rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2"
          >
            <option value="">{t('filter.all')}</option>
            {MEDIA_STATUSES.map((s) => (
              <option key={s} value={s}>
                {enumLabel(t, 'status', s)}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit">{t('filter.apply')}</Button>
      </form>
      {invalid ? (
        <p role="alert" className="mb-3 text-xs text-red">
          {t('filter.batchInvalid')}
        </p>
      ) : null}
      {operatorId === '' ? (
        <Banner tone="info">{t('noOperator')}</Banner>
      ) : (
        <Rows operatorId={operatorId} batchId={validBatch} status={status} />
      )}
    </>
  );
}

function Rows({
  operatorId,
  batchId,
  status,
}: {
  operatorId: string;
  batchId: string;
  status: string;
}) {
  const t = useT(MEDIA_MESSAGES);
  const tc = useCommonT();
  const list = useCursorList<Media>('listMedia', {
    operator_id: operatorId,
    batch_id: batchId || undefined,
    status: status || undefined,
  });
  const none = t('none');
  return (
    <>
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Media>
          emptyText={t('empty')}
          rows={list.items}
          rowKey={(m) => m.media_id}
          columns={[
            {
              key: 'id',
              header: t('col.media'),
              cell: (m) => <MediaLink id={m.media_id} />,
            },
            { key: 'kind', header: t('col.kind'), cell: (m) => enumLabel(t, 'kind', m.kind) },
            {
              key: 'status',
              header: t('col.status'),
              cell: (m) => (
                <Badge tone={statusTone(m.status)}>{enumLabel(t, 'status', m.status)}</Badge>
              ),
            },
            {
              key: 'batch',
              header: t('col.batch'),
              cell: (m) =>
                m.batch_id ? (
                  <>
                    <ObjectLabel type="media_batch" id={m.batch_id} />
                    {m.batch_kind ? ` (${enumLabel(t, 'batchKind', m.batch_kind)})` : ''}
                  </>
                ) : (
                  none
                ),
            },
            {
              key: 'event',
              header: t('col.event'),
              cell: (m) => (m.event_id ? <ObjectLabel type="event" id={m.event_id} /> : none),
            },
            {
              key: 'deposit',
              header: t('col.deposit'),
              cell: (m) => (
                <>
                  {enumLabel(t, 'deposit', m.deposit_status)}
                  {m.deposit_held > 0 ? (
                    <>
                      {' '}
                      (<Uv minor={m.deposit_held} />)
                    </>
                  ) : null}
                </>
              ),
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
    </>
  );
}

function MediaLink({ id }: { id: string }) {
  const locale = useLocale();
  return (
    <Link className="font-semibold text-ink underline" href={`/${locale}/media/${id}`}>
      {id.slice(0, 8)}
    </Link>
  );
}
