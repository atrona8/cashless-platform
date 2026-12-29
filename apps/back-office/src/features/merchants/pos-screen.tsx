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
import { ApiFailure, bffPost } from '@/lib/api/bff-client';
import { useCursorList } from '@/lib/api/use-cursor-list';
import { EntityAdmins } from '@/features/staff/entity-admins';
import { ParticipationDetail, useParticipation } from '@/features/events/participation-detail';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { CatalogPanel } from './catalog-panel';
import { FieldsDialog } from './fields-dialog';
import { MerchantCard } from './merchant-card';
import { MERCHANT_MESSAGES } from './messages';
import { PosDetail } from './pos-detail';

type PointOfSale = components['schemas']['PointOfSale'];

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
  const [capRefused, setCapRefused] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const list = useCursorList<PointOfSale>('listPointsOfSale', {
    operator_id: operatorId,
    participation_id: participationId,
  });
  // Le commerçant de la participation, pour sa fiche et ses administrateurs (UX-003).
  const merchantId = useParticipation(operatorId, participationId).data?.merchant_id;
  const selected = list.items.find((p) => p.pos_id === selectedId) ?? null;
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
      <ParticipationDetail
        operatorId={operatorId}
        eventId={eventId}
        participationId={participationId}
      />
      {merchantId ? (
        <div className="mb-6">
          <MerchantCard operatorId={operatorId} merchantId={merchantId} />
        </div>
      ) : null}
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
                  onClick={() => setSelectedId(p.pos_id)}
                >
                  {t('pos.open', { name: p.name })}
                </Button>
              ),
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {selected ? (
        <div className="mt-6">
          <PosDetail operatorId={operatorId} posId={selected.pos_id} />
          <CatalogPanel eventId={eventId} pos={selected} />
        </div>
      ) : null}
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
          conflictMessage={capRefused ? t('pos.create.cap') : undefined}
          call={(body, idempotencyKey) => {
            setCapRefused(false);
            return bffPost<Ok<'createPointOfSale'>>(
              'createPointOfSale',
              { operator_id: operatorId, participation_id: participationId },
              body,
              { idempotencyKey },
            ).catch((err: unknown) => {
              // `409 CONFLICT_STATE` : plafond de 100 vendeurs actifs, ou événement figé.
              setCapRefused(err instanceof ApiFailure && err.code === 'CONFLICT_STATE');
              throw err;
            });
          }}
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
