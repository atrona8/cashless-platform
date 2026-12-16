'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ContractsPanel } from '@/features/contracts/contracts-panel';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyValueList } from '@/components/ui/key-value';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { StaffOperatorScope, useStaff } from '@/lib/staff/staff-context';
import { EntityAdmins } from '@/features/staff/entity-admins';
import { EditOperatorDialog } from './edit-operator-dialog';
import { OPERATOR_MESSAGES } from './messages';

type Organizer = Ok<'getOrganizer'>;

export function OperatorDetail({ operatorId }: { operatorId: string }) {
  return (
    <RequireOperation op="getOperator">
      <Detail operatorId={operatorId} />
    </RequireOperation>
  );
}

function Detail({ operatorId }: { operatorId: string }) {
  const t = useT(OPERATOR_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const { can } = useStaff();
  const [editing, setEditing] = useState(false);
  const q = useQuery({
    queryKey: ['getOperator', operatorId],
    queryFn: () => bffGet<Ok<'getOperator'>>('getOperator', { operator_id: operatorId }),
  });
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const d = q.data;
  const none = t('none');
  // Le retour vers la liste n'existe que pour qui peut la lire (confort : l'API juge).
  const back = can('listOperators')
    ? { href: `/${locale}/operators`, label: t('detail.back') }
    : { href: `/${locale}`, label: t('detail.backOwn') };
  return (
    <>
      <PageHeader
        title={d.legal_name}
        subtitle={t('detail.title')}
        back={back}
        actions={
          can('updateOperator') ? (
            <Button type="button" onClick={() => setEditing(true)}>
              {t('edit.open')}
            </Button>
          ) : undefined
        }
      />
      {editing ? <EditOperatorDialog operator={d} onClose={() => setEditing(false)} /> : null}
      <div className="flex flex-col gap-6">
        <Card>
          <CardContent className="pt-6">
            <KeyValueList
              items={[
                { label: t('f.id'), value: d.operator_id },
                { label: t('f.legalName'), value: d.legal_name },
                { label: t('f.country'), value: d.country_code ?? none },
                { label: t('f.taxId'), value: d.tax_id ?? none },
                { label: t('f.created'), value: <DateTime iso={d.created_at} /> },
              ]}
            />
          </CardContent>
        </Card>
        <StaffOperatorScope operatorId={operatorId}>
          <EntityAdmins operatorId={operatorId} role="OPERATOR_ADMIN" scopeId={operatorId} />
        </StaffOperatorScope>
        <ContractsPanel kind="platform" operatorId={operatorId} />
        {can('listOrganizers') ? <OrganizersCard operatorId={operatorId} /> : null}
      </div>
    </>
  );
}

function OrganizersCard({ operatorId }: { operatorId: string }) {
  const t = useT(OPERATOR_MESSAGES);
  const list = useCursorList<Organizer>('listOrganizers', { operator_id: operatorId });
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('organizers.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
        {!list.error ? (
          <DataTable<Organizer>
            emptyText={t('organizers.empty')}
            rows={list.items}
            rowKey={(o) => o.organizer_id}
            columns={[
              { key: 'name', header: t('col.name'), cell: (o) => o.legal_name },
              {
                key: 'country',
                header: t('col.country'),
                cell: (o) => o.country_code ?? t('none'),
              },
              {
                key: 'created',
                header: t('col.created'),
                cell: (o) => <DateTime iso={o.created_at} />,
              },
            ]}
          />
        ) : null}
        <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      </CardContent>
    </Card>
  );
}
