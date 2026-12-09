'use client';
// PLT-10 : administrateurs de la plateforme (liste, ajout, retrait gardé).
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import type { Ok } from '@/lib/api/types';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { CreateAdminDialog } from './create-admin-dialog';
import { SUPERADMINS_MESSAGES } from './messages';
import { RevokeAdminDialog } from './revoke-admin-dialog';

type Admin = Ok<'listPlatformAdmins'>['data'][number];

export function SuperadminsScreen() {
  return (
    <RequireOperation op="listPlatformAdmins">
      <Body />
    </RequireOperation>
  );
}

function Body() {
  const t = useT(SUPERADMINS_MESSAGES);
  const tc = useCommonT();
  const qc = useQueryClient();
  const { can, profile } = useStaff();
  const [adding, setAdding] = useState(false);
  const [revoking, setRevoking] = useState<Admin | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const list = useCursorList<Admin>('listPlatformAdmins', {});
  const refresh = (): void => void qc.invalidateQueries({ queryKey: ['listPlatformAdmins'] });
  // Nom de la personne qui a attribué : résolu parmi les administrateurs lus, sinon 8 premiers caractères.
  const nameOf = (userId: string | null | undefined): string => {
    if (!userId) return t('none');
    const found = list.items.find((a) => a.user_id === userId);
    return found ? found.display_name : t('by.unknown', { id: userId.slice(0, 8) });
  };
  const columns = [
    { key: 'name', header: t('col.name'), cell: (a: Admin) => a.display_name },
    { key: 'email', header: t('col.email'), cell: (a: Admin) => a.email ?? t('none') },
    { key: 'since', header: t('col.since'), cell: (a: Admin) => <DateTime iso={a.granted_at} /> },
    { key: 'by', header: t('col.by'), cell: (a: Admin) => nameOf(a.granted_by) },
    ...(can('revokePlatformAdmin')
      ? [
          {
            key: 'revoke',
            header: '',
            cell: (a: Admin) =>
              a.user_id === profile.user_id ? null : (
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={`${t('revoke.button')} ${a.display_name}`}
                  onClick={() => setRevoking(a)}
                >
                  {t('revoke.button')}
                </Button>
              ),
          },
        ]
      : []),
  ];
  return (
    <>
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          can('createPlatformAdmin') ? (
            <Button type="button" onClick={() => setAdding(true)}>
              {t('add.open')}
            </Button>
          ) : undefined
        }
      />
      {notice ? (
        <Banner tone="success" className="mb-4">
          {notice}
        </Banner>
      ) : null}
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Admin>
          emptyText={t('empty')}
          rows={list.items}
          rowKey={(a) => a.assignment_id}
          columns={columns}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {adding ? (
        <CreateAdminDialog
          onClose={() => setAdding(false)}
          onCreated={(u) => {
            setAdding(false);
            setNotice(t('add.created', { name: u.display_name }));
            refresh();
          }}
        />
      ) : null}
      {revoking ? (
        <RevokeAdminDialog
          assignmentId={revoking.assignment_id}
          name={revoking.display_name}
          onClose={() => setRevoking(null)}
          onDone={() => {
            setNotice(t('revoke.done', { name: revoking.display_name }));
            setRevoking(null);
            refresh();
          }}
        />
      ) : null}
    </>
  );
}
