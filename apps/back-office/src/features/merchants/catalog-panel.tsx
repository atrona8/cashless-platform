'use client';
// Catalogue d'un point de vente : lecture, création, modification, désactivation et délégation au commerçant
// (UX-013). Seuls les champs changés partent ; l'API juge les droits et l'état de l'événement.
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useEvent } from '@/features/events/use-event';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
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
  const [edit, setEdit] = useState<null | Edit>(null);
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

  const canEditItem = can('updateCatalogItem') && manages;
  const canEditCategory = can('updateCatalogCategory') && manages;
  const closeEdit = (): void => setEdit(null);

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
        <div className="flex flex-wrap gap-2">
          {can('setCatalogPolicy') && q.data ? (
            <Button type="button" variant="secondary" onClick={() => setEdit({ kind: 'policy' })}>
              {t(q.data.merchant_manages ? 'cat.takeBack' : 'cat.delegate')}
            </Button>
          ) : null}
          {can('createCatalogCategory') && manages ? (
            <Button type="button" onClick={() => setDialog('category')}>
              {t('cat.addCategory')}
            </Button>
          ) : null}
        </div>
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
                {canEditCategory ? (
                  <span className="mr-auto flex items-center gap-2">
                    {c.active ? null : <Badge tone="neutral">{t('cat.inactive')}</Badge>}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={t('cat.editNamed', { name: label(c) })}
                      onClick={() => setEdit({ kind: 'category', category: c })}
                    >
                      {t('cat.edit')}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={t(c.active ? 'cat.disableNamed' : 'cat.enableNamed', {
                        name: label(c),
                      })}
                      onClick={() => setEdit({ kind: 'categoryState', category: c })}
                    >
                      {t(c.active ? 'cat.disable' : 'cat.enable')}
                    </Button>
                  </span>
                ) : null}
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
                  ...(canEditItem
                    ? [
                        {
                          key: 'actions',
                          header: t('cat.col.actions'),
                          cell: (i: Item) => (
                            <span className="flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                aria-label={t('cat.editNamed', { name: label(i) })}
                                onClick={() => setEdit({ kind: 'item', item: i })}
                              >
                                {t('cat.edit')}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                aria-label={t(i.active ? 'cat.disableNamed' : 'cat.enableNamed', {
                                  name: label(i),
                                })}
                                onClick={() => setEdit({ kind: 'itemState', item: i })}
                              >
                                {t(i.active ? 'cat.disable' : 'cat.enable')}
                              </Button>
                            </span>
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
      {edit ? (
        <CatalogEditDialog
          edit={edit}
          posId={pos.pos_id}
          merchantManages={q.data?.merchant_manages === true}
          name={edit.kind === 'policy' ? '' : label('item' in edit ? edit.item : edit.category)}
          onDone={() => {
            reload();
            closeEdit();
          }}
          onClose={closeEdit}
        />
      ) : null}
    </section>
  );
}

export type Edit =
  | { kind: 'item' | 'itemState'; item: Item }
  | { kind: 'category' | 'categoryState'; category: Category }
  | { kind: 'policy' };

/**
 * Modification ou confirmation d'un changement d'état ; le corps ne porte que ce qui change. `onConflict` (MCH-06,
 * WP17) : sur un `409` la saisie reste, le message dit que la fiche a changé et l'appelant relit le catalogue.
 */
export function CatalogEditDialog({
  edit,
  posId,
  merchantManages,
  name,
  onDone,
  onClose,
  onConflict,
}: {
  edit: Edit;
  posId: string;
  merchantManages: boolean;
  name: string;
  onDone: () => void;
  onClose: () => void;
  onConflict?: () => void;
}) {
  const t = useT(MERCHANT_MESSAGES);
  const text = (key: 'label_fr' | 'label_en'): Field => ({
    name: key,
    label: t(key === 'label_fr' ? 'cat.labelFr' : 'cat.labelEn'),
    kind: 'text',
    required: true,
    maxLength: 120,
  });
  const int = (key: string, labelKey: string, min: number, max?: number): Field => ({
    name: key,
    label: t(labelKey),
    kind: 'int',
    required: true,
    min,
    ...(max === undefined ? {} : { max }),
    hint: t(`${labelKey}.hint`),
  });

  let title: string;
  let confirm = t('cat.save');
  let notice: string | null = null;
  let fields: Field[] = [];
  let initial: Record<string, string> = {};
  let send: (body: Record<string, string | number>, idempotencyKey: string) => Promise<unknown>;

  if (edit.kind === 'policy') {
    title = t(merchantManages ? 'cat.takeBack' : 'cat.delegate');
    notice = t(merchantManages ? 'cat.takeBack.notice' : 'cat.delegate.notice');
    confirm = t('cat.confirm');
    send = (_, idempotencyKey) =>
      bffPost(
        'setCatalogPolicy',
        { pos_id: posId },
        { merchant_manages: !merchantManages },
        { idempotencyKey },
      );
  } else {
    const isItem = 'item' in edit;
    const current = isItem ? edit.item : edit.category;
    const op = isItem ? 'updateCatalogItem' : 'updateCatalogCategory';
    const params: Record<string, string> = isItem
      ? { item_id: edit.item.item_id }
      : { category_id: edit.category.category_id };
    const patch = (body: object, idempotencyKey: string): Promise<unknown> =>
      bffPost(op, params, body, { idempotencyKey });
    if (edit.kind === 'itemState' || edit.kind === 'categoryState') {
      const active = !current.active;
      title = t(active ? 'cat.enableNamed' : 'cat.disableNamed', { name });
      confirm = t(active ? 'cat.enable' : 'cat.disable');
      notice = t(active ? 'cat.enable.notice' : 'cat.disable.notice');
      send = (_, idempotencyKey) => patch({ active }, idempotencyKey);
    } else {
      title = t('cat.editNamed', { name });
      if ('item' in edit) notice = t('cat.edit.notice');
      fields = [text('label_fr'), text('label_en')];
      if ('item' in edit)
        fields.push(
          int('unit_price', 'cat.price', 1),
          int('vat_rate_bps', 'cat.vatRate', 0, 10000),
        );
      else fields.push({ name: 'position', label: t('cat.position'), kind: 'int', min: 0 });
      initial = Object.fromEntries(
        fields.map((f) => [
          f.name,
          String((current as unknown as Record<string, unknown>)[f.name]),
        ]),
      );
      send = (body, idempotencyKey) => {
        const changed = Object.fromEntries(
          Object.entries(body).filter(([k, v]) => String(v) !== initial[k]),
        );
        return Object.keys(changed).length === 0
          ? Promise.resolve(null)
          : patch(changed, idempotencyKey);
      };
    }
  }

  return (
    <FieldsDialog<unknown>
      title={title}
      fields={fields}
      initial={initial}
      confirmLabel={confirm}
      notice={notice ? <p className="mb-3 text-sm text-ink2">{notice}</p> : null}
      conflictMessage={onConflict ? t('edit.conflict') : undefined}
      call={
        onConflict
          ? async (body, idempotencyKey) => {
              try {
                return await send(body, idempotencyKey);
              } catch (e) {
                if (e instanceof ApiFailure && e.status === 409) onConflict();
                throw e;
              }
            }
          : send
      }
      onDone={onDone}
      onClose={onClose}
    />
  );
}
