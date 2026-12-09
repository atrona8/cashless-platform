'use client';
// SUP-07 : personnel bloqué de l'événement, lecture seule (aucun déblocage : voir la consigne affichée).
import { DataTable } from '@/components/data-table';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Banner } from '@/components/ui/banner';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import type { components } from '@cashless/contracts';
import { SUPERVISION_MESSAGES } from './messages';
import { useSupervisorEvents } from './use-supervisor-event';

type BlockedVendor = components['schemas']['BlockedVendor'];

export function BlockedVendorsScreen() {
  return (
    <RequireOperation op="listEventBlockedVendors">
      <Screen />
    </RequireOperation>
  );
}

function Screen() {
  const t = useT(SUPERVISION_MESSAGES);
  const locale = useLocale();
  const { current } = useSupervisorEvents();
  return (
    <>
      <PageHeader
        title={t('blocked.title')}
        back={{ href: `/${locale}/supervision`, label: t('blocked.back') }}
      />
      <Banner tone="info" className="mb-4">
        {t('blocked.instruction')}
      </Banner>
      {current ? <List eventId={current} /> : <Banner tone="info">{t('noEvent')}</Banner>}
    </>
  );
}

function List({ eventId }: { eventId: string }) {
  const t = useT(SUPERVISION_MESSAGES);
  const tc = useCommonT();
  const list = useCursorList<BlockedVendor>('listEventBlockedVendors', { event_id: eventId });
  if (list.error) return <ErrorBanner error={list.error} onRetry={list.reload} />;
  if (list.loading && list.items.length === 0) {
    return <p className="text-sm text-ink2">{tc('loading')}</p>;
  }
  return (
    <>
      <DataTable<BlockedVendor>
        emptyText={t('blocked.empty')}
        rows={list.items}
        rowKey={(v) => v.vendor_id}
        columns={[
          { key: 'name', header: t('blocked.col.name'), cell: (v) => v.display_name },
          {
            key: 'merchant',
            header: t('blocked.col.merchant'),
            cell: (v) => <ObjectLabel type="merchant" id={v.merchant_id} name={v.merchant_name} />,
          },
          {
            key: 'since',
            header: t('blocked.col.since'),
            cell: (v) =>
              v.locked_since ? <DateTime iso={v.locked_since} /> : t('blocked.unknownTime'),
          },
        ]}
      />
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
    </>
  );
}
