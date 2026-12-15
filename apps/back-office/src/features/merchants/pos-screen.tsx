'use client';
// ORG-08 : points de vente d'une participation, puis catalogue du point choisi.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AccessDenied } from '@/components/access-denied';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Button } from '@/components/ui/button';
import { bffPost } from '@/lib/api/bff-client';
import { useBoundedItems } from '@/lib/api/bounded-count';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { EntityAdmins } from '@/features/staff/entity-admins';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { CatalogPanel } from './catalog-panel';
import { FieldsDialog } from './fields-dialog';
import { MERCHANT_MESSAGES } from './messages';

type PointOfSale = components['schemas']['PointOfSale'];
type Participation = components['schemas']['Participation'];

export function PointsOfSaleScreen({
  eventId,
  participationId,
}: {
  eventId: string;
  participationId: string;
}) {
  return (
    <RequireOperation op="listPointsOfSale">
      <OperatorOnly eventId={eventId} participationId={participationId} />
    </RequireOperation>
  );
}

function OperatorOnly(props: { eventId: string; participationId: string }) {
  const { operatorId } = useStaff();
  return operatorId ? <Screen {...props} operatorId={operatorId} /> : <AccessDenied />;
}

function Screen({
  eventId,
  participationId,
  operatorId,
}: {
  eventId: string;
  participationId: string;
  operatorId: string;
}) {
  const t = useT(MERCHANT_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const qc = useQueryClient();
  const { can } = useStaff();
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<PointOfSale | null>(null);
  const list = useCursorList<PointOfSale>('listPointsOfSale', {
    operator_id: operatorId,
    participation_id: participationId,
  });
  // Le commerçant de la participation, pour ses administrateurs (UX-003).
  const participations = useBoundedItems<Participation>(
    'listParticipations',
    { operator_id: operatorId, event_id: eventId },
    { enabled: can('listParticipations') },
  );
  const merchantId = participations.data?.items.find(
    (p) => p.participation_id === participationId,
  )?.merchant_id;
  return (
    <>
      <PageHeader
        title={t('pos.title')}
        subtitle={t('pos.subtitle')}
        back={{ href: `/${locale}/events/${eventId}/merchants`, label: t('back') }}
        actions={
          can('createPointOfSale') ? (
            <Button type="button" onClick={() => setCreating(true)}>
              {t('pos.add')}
            </Button>
          ) : undefined
        }
      />
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<PointOfSale>
          emptyText={t('pos.empty')}
          rows={list.items}
          rowKey={(p) => p.pos_id}
          columns={[
            { key: 'name', header: t('pos.col.name'), cell: (p) => p.name },
            {
              key: 'open',
              header: t('pos.col.catalog'),
              cell: (p) => (
                <Button
                  type="button"
                  variant={selected?.pos_id === p.pos_id ? 'secondary' : 'ghost'}
                  size="sm"
                  aria-pressed={selected?.pos_id === p.pos_id}
                  onClick={() => setSelected(p)}
                >
                  {t('pos.open', { name: p.name })}
                </Button>
              ),
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {selected ? <CatalogPanel eventId={eventId} pos={selected} /> : null}
      {merchantId ? (
        <div className="mt-6">
          <EntityAdmins operatorId={operatorId} role="MERCHANT_ADMIN" scopeId={merchantId} />
        </div>
      ) : null}
      {creating ? (
        <FieldsDialog<Ok<'createPointOfSale'>>
          title={t('pos.create.title')}
          fields={[
            {
              name: 'name',
              label: t('pos.create.name'),
              kind: 'text',
              required: true,
              maxLength: 120,
            },
          ]}
          confirmLabel={t('pos.create.confirm')}
          call={(body, idempotencyKey) =>
            bffPost<Ok<'createPointOfSale'>>(
              'createPointOfSale',
              { operator_id: operatorId, participation_id: participationId },
              body,
              { idempotencyKey },
            )
          }
          onDone={() => {
            void qc.invalidateQueries({ queryKey: ['listPointsOfSale'] });
            setCreating(false);
          }}
          onClose={() => setCreating(false)}
        />
      ) : null}
    </>
  );
}
