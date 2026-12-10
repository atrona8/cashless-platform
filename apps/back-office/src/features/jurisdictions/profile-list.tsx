'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { JURISDICTION_MESSAGES, enumLabel } from './messages';
import { countryOptions } from './reference-options';
import { ProfileForm } from './profile-form';
import type { Profile } from './profile-write';
import { useQueryClient } from '@tanstack/react-query';

const COUNTRY = /^[A-Z]{2}$/;

export function ProfileList() {
  return (
    <RequireOperation op="listJurisdictionProfiles">
      <List />
    </RequireOperation>
  );
}

function List() {
  const t = useT(JURISDICTION_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const router = useRouter();
  const qc = useQueryClient();
  const { can } = useStaff();
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState('');
  const country = COUNTRY.test(filter) ? filter : undefined;
  const list = useCursorList<Profile>('listJurisdictionProfiles', { country_code: country });
  return (
    <>
      <PageHeader
        title={t('list.title')}
        subtitle={t('list.subtitle')}
        actions={
          can('createJurisdictionProfile') ? (
            <Button type="button" onClick={() => setCreating(true)}>
              {t('create.open')}
            </Button>
          ) : undefined
        }
      />
      <div className="mb-4 w-64">
        <Combobox
          id="jur-filter"
          label={t('list.filter')}
          options={[{ value: '', label: t('list.filter.all') }, ...countryOptions(locale)]}
          value={filter}
          onChange={(v) => setFilter(v ?? '')}
          emptyText={t('combo.empty')}
        />
      </div>
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Profile>
          emptyText={t('list.empty')}
          rows={list.items}
          rowKey={(p) => p.profile_id}
          columns={[
            {
              key: 'country',
              header: t('col.country'),
              cell: (p) => (
                <Link
                  className="text-ink underline"
                  href={`/${locale}/jurisdictions/${p.profile_id}`}
                >
                  {p.country_code}
                </Link>
              ),
            },
            { key: 'version', header: t('col.version'), cell: (p) => p.version },
            {
              key: 'from',
              header: t('col.validFrom'),
              cell: (p) => <DateTime iso={p.valid_from} />,
            },
            {
              key: 'breakage',
              header: t('col.breakage'),
              cell: (p) => enumLabel(t, 'breakage', p.breakage_destination),
            },
            {
              key: 'prov',
              header: t('col.provisional'),
              cell: (p) =>
                p.provisional_fields.length > 0 ? (
                  <Badge tone="warn">{p.provisional_fields.length}</Badge>
                ) : (
                  ''
                ),
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {creating ? (
        <ProfileForm
          mode="create"
          onClose={() => setCreating(false)}
          onConflict={() => void qc.invalidateQueries({ queryKey: ['listJurisdictionProfiles'] })}
          onDone={(r) => {
            setCreating(false);
            void qc.invalidateQueries({ queryKey: ['listJurisdictionProfiles'] });
            if (r.kind === 'created')
              router.push(`/${locale}/jurisdictions/${r.profile.profile_id}`);
          }}
        />
      ) : null}
    </>
  );
}
