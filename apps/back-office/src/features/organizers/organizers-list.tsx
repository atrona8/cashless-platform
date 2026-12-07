'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AccessDenied } from '@/components/access-denied';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Button } from '@/components/ui/button';
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { components } from '@cashless/contracts';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { CreateOrganizerDialog } from './create-organizer-dialog';
import { ORGANIZER_MESSAGES } from './messages';

type Organizer = components['schemas']['Organizer'];

export function OrganizersList() {
  return (
    <RequireOperation op="listOrganizers">
      <OperatorOnly />
    </RequireOperation>
  );
}

/** Plateforme (`operatorId` vide) : l'API refuse ; aucune requête n'part sans prestataire. */
function OperatorOnly() {
  const { operatorId } = useStaff();
  return operatorId ? <List operatorId={operatorId} /> : <AccessDenied />;
}

function List({ operatorId }: { operatorId: string }) {
  const t = useT(ORGANIZER_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const router = useRouter();
  const { can } = useStaff();
  const [creating, setCreating] = useState(false);
  const list = useCursorList<Organizer>('listOrganizers', { operator_id: operatorId });
  const none = t('none');
  return (
    <>
      <PageHeader
        title={t('list.title')}
        subtitle={t('list.subtitle')}
        actions={
          can('createOrganizer') ? (
            <Button type="button" onClick={() => setCreating(true)}>
              {t('create.open')}
            </Button>
          ) : undefined
        }
      />
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Organizer>
          emptyText={t('list.empty')}
          rows={list.items}
          rowKey={(o) => o.organizer_id}
          columns={[
            {
              key: 'name',
              header: t('col.legalName'),
              cell: (o) => (
                <Link
                  className="text-ink underline"
                  href={`/${locale}/organizers/${o.organizer_id}`}
                >
                  {o.legal_name}
                </Link>
              ),
            },
            { key: 'country', header: t('col.country'), cell: (o) => o.country_code ?? none },
            { key: 'tax', header: t('col.taxId'), cell: (o) => o.tax_id ?? none },
            {
              key: 'created',
              header: t('col.createdAt'),
              cell: (o) => <DateTime iso={o.created_at} />,
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {creating ? (
        <CreateOrganizerDialog
          operatorId={operatorId}
          onDone={(o) => router.push(`/${locale}/organizers/${o.organizer_id}`)}
          onClose={() => setCreating(false)}
        />
      ) : null}
    </>
  );
}
