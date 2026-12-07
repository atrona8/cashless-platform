'use client';
import Link from 'next/link';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Button } from '@/components/ui/button';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { CreateOperatorDialog } from './create-operator-dialog';
import { OPERATOR_MESSAGES } from './messages';

type Operator = Ok<'getOperator'>;

export function OperatorsList() {
  return (
    <RequireOperation op="listOperators">
      <List />
    </RequireOperation>
  );
}

function List() {
  const t = useT(OPERATOR_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const [creating, setCreating] = useState(false);
  const list = useCursorList<Operator>('listOperators', {});
  return (
    <>
      <PageHeader
        title={t('list.title')}
        subtitle={t('list.subtitle')}
        actions={
          can('createOperator') ? (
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
        <DataTable<Operator>
          emptyText={t('list.empty')}
          rows={list.items}
          rowKey={(o) => o.operator_id}
          columns={[
            {
              key: 'name',
              header: t('col.name'),
              cell: (o) => (
                <Link
                  className="font-semibold text-ink hover:underline"
                  href={`/${locale}/operators/${o.operator_id}`}
                >
                  {o.legal_name}
                </Link>
              ),
            },
            { key: 'country', header: t('col.country'), cell: (o) => o.country_code ?? t('none') },
            {
              key: 'created',
              header: t('col.created'),
              cell: (o) => <DateTime iso={o.created_at} />,
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {creating ? <CreateOperatorDialog onClose={() => setCreating(false)} /> : null}
    </>
  );
}
