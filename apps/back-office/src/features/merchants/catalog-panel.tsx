'use client';
// Catalogue d'un point de vente (lecture, création de catégorie et d'article ; aucune modification).
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useEvent } from '@/features/events/use-event';
import { bffGet, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import type { components } from '@cashless/contracts';
import { COHERENCE_MESSAGES } from '@/features/coherence/messages';
import { FieldsDialog, type Field } from './fields-dialog';
import { MERCHANT_MESSAGES } from './messages';

type PointOfSale = components['schemas']['PointOfSale'];
type Item = components['schemas']['CatalogItemAdmin'];
type Category = components['schemas']['CatalogCategory'];

export function CatalogPanel({ eventId, pos }: { eventId: string; pos: PointOfSale }) {
  const t = useT(MERCHANT_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const qc = useQueryClient();
  const { can, roles } = useStaff();
  const tg = useT(COHERENCE_MESSAGES);
  const currency = useEvent(eventId).data?.currency;
  const [dialog, setDialog] = useState<null | 'category' | { categoryId: string }>(null);
  const q = useQuery({
    queryKey: ['getCatalog', pos.pos_id],
    queryFn: () => bffGet<Ok<'getCatalog'>>('getCatalog', { pos_id: pos.pos_id }),
  });
  const label = (x: { label_fr: string; label_en: string }): string =>
    locale === 'en' ? x.label_en : x.label_fr;
  const reload = (): void => void qc.invalidateQueries({ queryKey: ['getCatalog', pos.pos_id] });
  const close = (): void => setDialog(null);
  // Un `MERCHANT_ADMIN` seul gère le catalogue seulement si l'organisateur l'a délégué (`merchant_manages`), sinon 403.
  const staffManages = roles.has('OPERATOR_ADMIN') || roles.has('ORGANIZER_ADMIN');
  const delegated = !q.data || q.data.merchant_manages === true;
  const manages = staffManages || delegated;
  const labels = (): Field[] => [
    { name: 'label_fr', label: t('cat.labelFr'), kind: 'text', required: true, maxLength: 120 },
    { name: 'label_en', label: t('cat.labelEn'), kind: 'text', required: true, maxLength: 120 },
  ];

  return (
    <section className="mt-8" aria-label={t('cat.title', { name: pos.name })}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t('cat.title', { name: pos.name })}</h2>
          {q.data ? (
            <p className="text-sm text-ink2">
              {t('cat.version', { version: q.data.version })}
              {q.data.merchant_manages ? ` · ${t('cat.merchantManages')}` : ''}
            </p>
          ) : null}
        </div>
        {can('createCatalogCategory') && manages ? (
          <Button type="button" onClick={() => setDialog('category')}>
            {t('cat.addCategory')}
          </Button>
        ) : null}
      </div>
      {!manages && (can('createCatalogCategory') || can('createCatalogItem')) ? (
        <p className="mb-3 text-sm text-ink2">{tg('catalog.notDelegated')}</p>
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
                {can('createCatalogItem') && manages ? (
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
    </section>
  );
}
