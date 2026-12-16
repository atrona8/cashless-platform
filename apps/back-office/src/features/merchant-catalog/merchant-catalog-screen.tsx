'use client';
// MCH-06 : catalogue des points de vente du commerçant, par événement. Lecture seule tant que l'organisateur n'a
// pas délégué la gestion (`merchant_manages`) ; les écritures sont celles de l'ORG-08, sur les mêmes opérations.
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  useMerchantEvents,
  useMerchantId,
  type MerchantEventRow,
} from '@/features/merchant-space/use-merchant-space';
import { CatalogEditDialog } from '@/features/merchants/catalog-panel';
import { FieldsDialog, type Field } from '@/features/merchants/fields-dialog';
import { MERCHANT_MESSAGES } from '@/features/merchants/messages';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { MERCHANT_CATALOG_MESSAGES } from './messages';

type PointOfSale = components['schemas']['PointOfSale'];
type Item = components['schemas']['CatalogItemAdmin'];
type Category = components['schemas']['CatalogCategory'];
type VersionItem = components['schemas']['CatalogVersionItem'];

const SELECT =
  'h-9 rounded-r border border-line2 bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2';

export function MerchantCatalogScreen() {
  return (
    <RequireOperation op="getCatalog">
      <Screen />
    </RequireOperation>
  );
}

function Screen() {
  const t = useT(MERCHANT_CATALOG_MESSAGES);
  const merchantId = useMerchantId();
  return (
    <>
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      {merchantId ? (
        <Events merchantId={merchantId} />
      ) : (
        <Banner tone="info">{t('noMerchant')}</Banner>
      )}
    </>
  );
}

function Events({ merchantId }: { merchantId: string }) {
  const t = useT(MERCHANT_CATALOG_MESSAGES);
  const events = useMerchantEvents(merchantId);
  const [eventId, setEventId] = useState('');
  const first = events.items[0]?.event_id ?? '';
  const chosen = events.items.find((e) => e.event_id === eventId) ?? events.items[0];
  useEffect(() => {
    if (!eventId && first) setEventId(first);
  }, [eventId, first]);
  if (events.error) return <ErrorBanner error={events.error} onRetry={events.reload} />;
  if (!events.loading && events.items.length === 0) {
    return <Banner tone="info">{t('noEvents')}</Banner>;
  }
  return (
    <>
      <div className="mb-4">
        <Label htmlFor="catalog-event">{t('event')}</Label>
        <select
          id="catalog-event"
          className={SELECT}
          value={chosen?.event_id ?? ''}
          onChange={(e) => setEventId(e.target.value)}
        >
          {events.items.map((e) => (
            <option key={e.event_id} value={e.event_id}>
              {e.name}
            </option>
          ))}
        </select>
        <LoadMore hasMore={events.hasMore} onLoadMore={events.loadMore} loading={events.loading} />
      </div>
      {chosen ? <PointsOfSale key={chosen.event_id} event={chosen} /> : null}
    </>
  );
}

function PointsOfSale({ event }: { event: MerchantEventRow }) {
  const t = useT(MERCHANT_CATALOG_MESSAGES);
  const { operatorId, can } = useStaff();
  const [posId, setPosId] = useState('');
  const list = useCursorList<PointOfSale>('listPointsOfSale', {
    operator_id: operatorId || undefined,
    participation_id: event.participation_id,
  });
  const chosen = list.items.find((p) => p.pos_id === posId) ?? list.items[0];
  if (operatorId === '' || !can('listPointsOfSale')) {
    return <Banner tone="info">{t('noOperator')}</Banner>;
  }
  if (list.error) return <ErrorBanner error={list.error} onRetry={list.reload} />;
  if (!list.loading && list.items.length === 0) return <Banner tone="info">{t('noPos')}</Banner>;
  return (
    <>
      <div className="mb-4">
        <Label htmlFor="catalog-pos">{t('pos')}</Label>
        <select
          id="catalog-pos"
          className={SELECT}
          value={chosen?.pos_id ?? ''}
          onChange={(e) => setPosId(e.target.value)}
        >
          {list.items.map((p) => (
            <option key={p.pos_id} value={p.pos_id}>
              {p.name}
            </option>
          ))}
        </select>
        <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      </div>
      {chosen ? (
        <CatalogView
          key={chosen.pos_id}
          eventId={event.event_id}
          closed={event.status === 'CLOSED'}
          pos={chosen}
        />
      ) : null}
    </>
  );
}

function CatalogView({
  eventId,
  closed,
  pos,
}: {
  eventId: string;
  closed: boolean;
  pos: PointOfSale;
}) {
  const t = useT(MERCHANT_MESSAGES);
  const tm = useT(MERCHANT_CATALOG_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const qc = useQueryClient();
  const { can, operatorId } = useStaff();
  const merchantId = useMerchantId();
  const [dialog, setDialog] = useState<null | 'category' | { categoryId: string }>(null);
  const [editing, setEditing] = useState<Item | null>(null);
  const [version, setVersion] = useState<number | null>(null);
  const q = useQuery({
    queryKey: ['getCatalog', pos.pos_id],
    queryFn: () => bffGet<Ok<'getCatalog'>>('getCatalog', { pos_id: pos.pos_id }),
  });
  // Devise de l'événement : le relevé du commerçant la porte (le commerçant ne lit pas l'événement lui-même).
  const statement = useQuery({
    queryKey: ['merchant-catalog-currency', operatorId, eventId, merchantId],
    queryFn: () =>
      bffGet<{ currency?: string }>('getPartyStatement', {
        operator_id: operatorId,
        event_id: eventId,
        party_kind: 'MERCHANT',
        party_id: merchantId,
        limit: 1,
      }),
    enabled: Boolean(merchantId) && operatorId !== '' && can('getPartyStatement'),
    staleTime: 60_000,
  });
  const currency = statement.data?.currency;
  const label = (x: { label_fr: string; label_en: string }): string =>
    locale === 'en' ? x.label_en : x.label_fr;
  const reload = (): void => void qc.invalidateQueries({ queryKey: ['getCatalog', pos.pos_id] });
  const close = (): void => setDialog(null);
  // Écriture seulement après délégation (`merchant_manages`) : sans elle l'API répond 403, l'écran ne la propose pas.
  // Événement `CLOSED` : lecture seule (l'API répondrait `409` à toute écriture).
  const manages = q.data?.merchant_manages === true && !closed;
  const canEditItem = manages && can('updateCatalogItem');
  const currentVersion = q.data?.version ?? 1;
  const labels = (): Field[] => [
    { name: 'label_fr', label: t('cat.labelFr'), kind: 'text', required: true, maxLength: 120 },
    { name: 'label_en', label: t('cat.labelEn'), kind: 'text', required: true, maxLength: 120 },
  ];
  return (
    <section aria-label={t('cat.title', { name: pos.name })}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t('cat.title', { name: pos.name })}</h2>
          {q.data ? (
            <p className="text-sm text-ink2">{t('cat.version', { version: q.data.version })}</p>
          ) : null}
        </div>
        {manages && can('createCatalogCategory') ? (
          <Button type="button" onClick={() => setDialog('category')}>
            {t('cat.addCategory')}
          </Button>
        ) : null}
      </div>
      {q.data ? (
        <Banner tone="info" className="mb-3">
          {closed ? tm('closed') : manages ? tm('managed') : tm('readOnly')}
        </Banner>
      ) : null}
      {q.data && currentVersion > 1 && can('getCatalogVersion') ? (
        <div className="mb-4">
          <Label htmlFor="catalog-version">{tm('version.label')}</Label>
          <select
            id="catalog-version"
            className={SELECT}
            value={version === null ? '' : String(version)}
            onChange={(e) => setVersion(e.target.value === '' ? null : Number(e.target.value))}
          >
            <option value="">{tm('version.current', { version: currentVersion })}</option>
            {Array.from({ length: currentVersion - 1 }, (_, i) => currentVersion - 1 - i).map(
              (n) => (
                <option key={n} value={n}>
                  {tm('version.option', { version: n })}
                </option>
              ),
            )}
          </select>
        </div>
      ) : null}
      {version !== null ? (
        <VersionView
          key={version}
          posId={pos.pos_id}
          version={version}
          currency={currency}
          label={label}
        />
      ) : null}
      {q.error ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {q.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {q.data && q.data.categories.length === 0 ? (
        <p className="text-sm text-ink2">{t('cat.empty')}</p>
      ) : null}
      {q.data?.categories.map((c: Category) => {
        const items = q.data.items.filter((i) => i.category_id === c.category_id);
        return (
          <Card key={c.category_id} className="mb-4">
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <CardTitle>{label(c)}</CardTitle>
                {manages && can('createCatalogItem') ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setDialog({ categoryId: c.category_id })}
                  >
                    {t('cat.addItem', { category: label(c) })}
                  </Button>
                ) : null}
              </div>
            </CardHeader>
            <CardContent>
              <DataTable<Item>
                emptyText={t('cat.items.empty')}
                rows={items}
                rowKey={(i) => i.item_id}
                columns={[
                  { key: 'name', header: t('cat.col.item'), cell: (i) => label(i) },
                  {
                    key: 'price',
                    header: t('cat.col.price'),
                    cell: (i) =>
                      currency ? <Money minor={i.unit_price} currency={currency} /> : i.unit_price,
                  },
                  {
                    key: 'vat',
                    header: t('cat.col.vat'),
                    cell: (i) =>
                      t('cat.vat', { pct: (i.vat_rate_bps / 100).toLocaleString(locale) }),
                  },
                  {
                    key: 'state',
                    header: t('cat.col.state'),
                    cell: (i) => (
                      <Badge tone={i.active ? 'ok' : 'neutral'}>
                        {t(i.active ? 'cat.active' : 'cat.inactive')}
                      </Badge>
                    ),
                  },
                  ...(canEditItem
                    ? [
                        {
                          key: 'actions',
                          header: t('cat.col.actions'),
                          cell: (i: Item) => (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              aria-label={t('cat.editNamed', { name: label(i) })}
                              onClick={() => setEditing(i)}
                            >
                              {t('cat.edit')}
                            </Button>
                          ),
                        },
                      ]
                    : []),
                ]}
              />
            </CardContent>
          </Card>
        );
      })}
      {dialog === 'category' ? (
        <FieldsDialog<Ok<'createCatalogCategory'>>
          title={t('cat.category.title')}
          fields={[
            ...labels(),
            { name: 'position', label: t('cat.position'), kind: 'int', min: 0 },
          ]}
          confirmLabel={t('cat.category.confirm')}
          call={(body, idempotencyKey) =>
            bffPost<Ok<'createCatalogCategory'>>(
              'createCatalogCategory',
              { pos_id: pos.pos_id },
              body,
              { idempotencyKey },
            )
          }
          onDone={() => {
            reload();
            close();
          }}
          onClose={close}
        />
      ) : null}
      {dialog !== null && dialog !== 'category' ? (
        <FieldsDialog<Ok<'createCatalogItem'>>
          title={t('cat.item.title')}
          fields={[
            ...labels(),
            {
              name: 'unit_price',
              label: t('cat.price'),
              kind: 'int',
              required: true,
              min: 1,
              hint: t('cat.price.hint'),
            },
            {
              name: 'vat_rate_bps',
              label: t('cat.vatRate'),
              kind: 'int',
              required: true,
              min: 0,
              max: 10000,
              hint: t('cat.vatRate.hint'),
            },
          ]}
          confirmLabel={t('cat.item.confirm')}
          call={(body, idempotencyKey) =>
            bffPost<Ok<'createCatalogItem'>>(
              'createCatalogItem',
              { category_id: dialog.categoryId },
              body,
              { idempotencyKey },
            )
          }
          onDone={() => {
            reload();
            close();
          }}
          onClose={close}
        />
      ) : null}
      {editing ? (
        <CatalogEditDialog
          edit={{ kind: 'item', item: editing }}
          posId={pos.pos_id}
          merchantManages
          name={label(editing)}
          onDone={() => {
            reload();
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
          onConflict={reload}
        />
      ) : null}
    </section>
  );
}

/** Version passée du catalogue, en lecture seule (`getCatalogVersion`) : articles, prix, taux, libellés. */
function VersionView({
  posId,
  version,
  currency,
  label,
}: {
  posId: string;
  version: number;
  currency: string | undefined;
  label: (x: { label_fr: string; label_en: string }) => string;
}) {
  const t = useT(MERCHANT_MESSAGES);
  const tm = useT(MERCHANT_CATALOG_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const q = useQuery({
    queryKey: ['getCatalogVersion', posId, version],
    queryFn: () => bffGet<Ok<'getCatalogVersion'>>('getCatalogVersion', { pos_id: posId, version }),
  });
  return (
    <section aria-label={tm('version.region', { version })} className="mb-4">
      <Banner tone="info" className="mb-3">
        {tm('version.readOnly')}
      </Banner>
      {q.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {q.error instanceof ApiFailure && q.error.status === 404 ? (
        <Banner tone="warn">{tm('version.notFound')}</Banner>
      ) : q.error ? (
        <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />
      ) : null}
      {q.data ? (
        <DataTable<VersionItem>
          emptyText={tm('version.empty')}
          rows={q.data.items}
          rowKey={(i) => i.item_id}
          columns={[
            { key: 'name', header: t('cat.col.item'), cell: (i) => label(i) },
            {
              key: 'price',
              header: t('cat.col.price'),
              cell: (i) =>
                currency ? <Money minor={i.unit_price} currency={currency} /> : i.unit_price,
            },
            {
              key: 'vat',
              header: t('cat.col.vat'),
              cell: (i) => t('cat.vat', { pct: (i.vat_rate_bps / 100).toLocaleString(locale) }),
            },
          ]}
        />
      ) : null}
    </section>
  );
}
