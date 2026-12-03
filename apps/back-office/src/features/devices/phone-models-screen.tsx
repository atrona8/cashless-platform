'use client';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { components } from '@cashless/contracts';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { DEVICES_MESSAGES } from './messages';
import { NfcBadge } from './nfc-badge';

type PhoneModel = components['schemas']['PhoneModel'];

export function PhoneModelsScreen() {
  return (
    <RequireOperation op="listPhoneModels">
      <Models />
    </RequireOperation>
  );
}

function Models() {
  const t = useT(DEVICES_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const list = useCursorList<PhoneModel>('listPhoneModels', {});
  // Date seule (AAAA-MM-JJ) : rendue en UTC pour ne pas glisser d'un jour selon le fuseau.
  const day = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, { timeZone: 'UTC' });
  return (
    <>
      <PageHeader title={t('phoneModels.title')} />
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-slate-600">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<PhoneModel>
          emptyText={t('pm.empty')}
          rows={list.items}
          rowKey={(m) => `${m.manufacturer}/${m.model}`}
          columns={[
            { key: 'manufacturer', header: t('pm.manufacturer'), cell: (m) => m.manufacturer },
            { key: 'model', header: t('pm.model'), cell: (m) => m.model },
            { key: 'level', header: t('pm.level'), cell: (m) => <NfcBadge level={m.nfc_level} /> },
            { key: 'measured', header: t('pm.measuredAt'), cell: (m) => day(m.measured_at) },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
    </>
  );
}
