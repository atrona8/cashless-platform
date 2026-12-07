'use client';
import Link from 'next/link';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { components } from '@cashless/contracts';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { PSP_MESSAGES } from './messages';

type Organizer = components['schemas']['Organizer'];

export function PspHome() {
  return (
    <RequireOperation op="listOrganizers">
      <Organizers />
    </RequireOperation>
  );
}

function Organizers() {
  const t = useT(PSP_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { operatorId } = useStaff();
  // `ORGANIZER_ADMIN` ne reçoit que le sien : c'est l'API qui filtre.
  const list = useCursorList<Organizer>('listOrganizers', { operator_id: operatorId });
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-slate-600">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Organizer>
          emptyText={t('organizers.empty')}
          rows={list.items}
          rowKey={(o) => o.organizer_id}
          columns={[
            {
              key: 'name',
              header: t('col.organizer'),
              cell: (o) => (
                <Link className="text-blue-700 underline" href={`/${locale}/psp/${o.organizer_id}`}>
                  {o.legal_name}
                </Link>
              ),
            },
            { key: 'country', header: t('col.country'), cell: (o) => o.country_code ?? t('none') },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
    </>
  );
}
