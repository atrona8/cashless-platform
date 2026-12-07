'use client';
import Link from 'next/link';
import { useState } from 'react';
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
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { components } from '@cashless/contracts';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { CreatePspDialog } from './create-psp-dialog';
import { PSP_MESSAGES, enumLabel } from './messages';

type Psp = components['schemas']['PspConfiguration'];
export const PSP_TONES: Record<string, BadgeTone> = {
  DRAFT: 'neutral',
  ACTIVE: 'ok',
  SUSPENDED: 'warn',
};

export function PspList({ organizerId }: { organizerId: string }) {
  return (
    <RequireOperation op="listPspConfigurations">
      <List organizerId={organizerId} />
    </RequireOperation>
  );
}

function List({ organizerId }: { organizerId: string }) {
  const t = useT(PSP_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  const list = useCursorList<Psp>('listPspConfigurations', { organizer_id: organizerId });
  const none = t('none');
  return (
    <>
      <PageHeader
        title={t('list.title')}
        actions={
          can('createPspConfiguration') ? (
            <Button type="button" onClick={() => setCreating(true)}>
              {t('create.open')}
            </Button>
          ) : undefined
        }
      />
      <p className="mb-4 text-sm text-ink2">
        <ObjectLabel type="organizer" id={organizerId} />
      </p>
      {created ? (
        <Banner tone="info" className="mb-4">
          {t('create.done')}{' '}
          <Link className="underline" href={`/${locale}/psp/config/${created}`}>
            {t('create.done.link')}
          </Link>
        </Banner>
      ) : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Psp>
          emptyText={t('list.empty')}
          rows={list.items}
          rowKey={(p) => p.psp_config_id}
          columns={[
            {
              key: 'method',
              header: t('col.method'),
              cell: (p) => (
                <Link
                  className="text-ink underline"
                  href={`/${locale}/psp/config/${p.psp_config_id}`}
                >
                  {enumLabel(t, 'method', p.method)}
                </Link>
              ),
            },
            {
              key: 'provider',
              header: t('col.provider'),
              cell: (p) => enumLabel(t, 'provider', p.provider),
            },
            {
              key: 'status',
              header: t('col.status'),
              cell: (p) => (
                <Badge tone={PSP_TONES[p.status] ?? 'neutral'}>
                  {enumLabel(t, 'status', p.status)}
                </Badge>
              ),
            },
            {
              key: 'default',
              header: t('col.default'),
              cell: (p) => (p.is_default ? t('yes') : t('no')),
            },
            { key: 'version', header: t('col.version'), cell: (p) => p.version },
            {
              key: 'from',
              header: t('col.validFrom'),
              cell: (p) => (p.valid_from ? <DateTime iso={p.valid_from} /> : none),
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {creating ? (
        <CreatePspDialog
          organizerId={organizerId}
          onDone={(c) => {
            setCreated(c.psp_config_id);
            setCreating(false);
          }}
          onClose={() => setCreating(false)}
        />
      ) : null}
    </>
  );
}
