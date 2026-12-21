'use client';
// ORG-13, fiche d'un lot : inventaire (`getMediaBatchInventory`) et changement de statut (`setMediaBatchStatus`).
// Seuls les passages admis par le contrat sont proposés ; un `409` recharge le lot et le dit.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { KeyFigures } from '@/components/ui/key-figures';
import { KeyValueList } from '@/components/ui/key-value';
import { Uv } from '@/components/uv';
import { WriteDialog } from '@/components/write-dialog';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { BATCH_MESSAGES, enumLabel } from './messages';
import { batchTone, nextStatuses } from './transitions';
import { BatchEditDialog } from './batch-edit-dialog';
import { ClaimAssociations } from './claim-associations';
import { ClaimCodeOrder } from './claim-codes';
import { PreloadCatchUp } from './preload-catchup';
import { useEvent } from '@/features/events/use-event';

const COUNTERS = [
  'ordered',
  'registered',
  'in_stock',
  'issued',
  'active',
  'suspended',
  'blacklisted',
  'replaced',
  'released',
  'retired',
  'missing',
] as const;

export function BatchDetail({ batchId }: { batchId: string }) {
  return (
    <RequireOperation op="getMediaBatchInventory">
      <Detail batchId={batchId} />
    </RequireOperation>
  );
}

function Detail({ batchId }: { batchId: string }) {
  const t = useT(BATCH_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const qc = useQueryClient();
  const { operatorId, can } = useStaff();
  const [target, setTarget] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [editing, setEditing] = useState(false);
  const params = { operator_id: operatorId, batch_id: batchId };
  const batch = useQuery({
    queryKey: ['getMediaBatch', batchId],
    queryFn: () => bffGet<Ok<'getMediaBatch'>>('getMediaBatch', params),
    enabled: operatorId !== '',
  });
  const inventory = useQuery({
    queryKey: ['getMediaBatchInventory', batchId],
    queryFn: () => bffGet<Ok<'getMediaBatchInventory'>>('getMediaBatchInventory', params),
    enabled: operatorId !== '',
  });
  // Événement clos : plus aucune écriture sur le lot (lecture seule, bandeau). Lot sans événement : jamais clos ici.
  const event = useEvent(batch.data?.event_id ?? undefined);
  const readOnly = event.data?.status === 'CLOSED';
  const reload = (): void => {
    void qc.invalidateQueries({ queryKey: ['getMediaBatch', batchId] });
    void qc.invalidateQueries({ queryKey: ['getMediaBatchInventory', batchId] });
    void qc.invalidateQueries({ queryKey: ['listMediaBatches'] });
  };

  if (operatorId === '') return <p className="text-sm text-ink2">{t('noOperator')}</p>;
  if (batch.isPending || inventory.isPending) {
    return <p className="text-sm text-ink2">{tc('loading')}</p>;
  }
  if (batch.error || inventory.error) {
    return (
      <ErrorBanner
        error={batch.error ?? inventory.error}
        onRetry={() => {
          void batch.refetch();
          void inventory.refetch();
        }}
      />
    );
  }
  const b = batch.data;
  const inv = inventory.data;
  const none = t('none');
  const moves = can('setMediaBatchStatus') ? nextStatuses(b.status) : [];
  const figures = COUNTERS.map((c) => ({
    label: t(`inv.${c}`),
    value: <span className="tabular-nums">{inv[c]}</span>,
  }));

  const run = async (
    idempotencyKey: string,
    reason: string,
  ): Promise<Ok<'setMediaBatchStatus'>> => {
    const to = target ?? '';
    const body = to === 'SUSPENDED' ? { status: to, reason } : { status: to };
    try {
      return await bffPost<Ok<'setMediaBatchStatus'>>('setMediaBatchStatus', params, body, {
        idempotencyKey,
      });
    } catch (err) {
      // Passage devenu impossible : l'état affiché est périmé, on recharge et on le dit.
      if (err instanceof ApiFailure && err.status === 409) {
        setStale(true);
        setTarget(null);
        reload();
      }
      throw err;
    }
  };

  return (
    <>
      <PageHeader
        title={`${t('detail.title')} ${b.print_order_ref || b.batch_id.slice(0, 8)}`}
        back={{ href: `/${locale}/media/batches`, label: t('detail.back') }}
        actions={<Badge tone={batchTone(b.status)}>{enumLabel(t, 'status', b.status)}</Badge>}
      />
      {readOnly ? (
        <Banner tone="info" className="mb-4">
          {t('readonly')}
        </Banner>
      ) : null}
      {stale ? (
        <Banner tone="warn" className="mb-4">
          {t('detail.stale')}
        </Banner>
      ) : null}
      <Card>
        <CardContent className="pt-6">
          <KeyValueList
            items={[
              { label: t('col.kind'), value: enumLabel(t, 'kind', b.kind) },
              { label: t('col.quantity'), value: b.quantity },
              {
                label: t('f.organizer'),
                value: <ObjectLabel type="organizer" id={b.organizer_id} />,
              },
              {
                label: t('f.event'),
                value: b.event_id ? <ObjectLabel type="event" id={b.event_id} /> : none,
              },
              { label: t('f.keyIndex'), value: b.key_index },
              { label: t('f.keyMode'), value: enumLabel(t, 'keyMode', b.key_mode) },
              { label: t('f.reuse'), value: enumLabel(t, 'reuse', b.reuse_policy) },
              { label: t('f.printRef'), value: b.print_order_ref || none },
              { label: t('f.preload'), value: <Uv minor={b.preload_promo_amount} /> },
              { label: t('f.deposit'), value: <Uv minor={b.deposit_amount} /> },
              {
                label: t('f.depositMode'),
                value: b.deposit_mode ? enumLabel(t, 'depositMode', b.deposit_mode) : none,
              },
              { label: t('f.claimCodes'), value: b.claim_codes_issued ? t('yes') : t('no') },
              { label: t('col.created'), value: <DateTime iso={b.created_at} /> },
            ]}
          />
        </CardContent>
      </Card>
      {moves.length > 0 && !readOnly ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {moves.map((s) => (
            <Button key={s} variant="secondary" onClick={() => setTarget(s)}>
              {t(`move.${s}`)}
            </Button>
          ))}
        </div>
      ) : null}
      {can('updateMediaBatch') && b.status === 'ORDERED' && !readOnly ? (
        <div className="mt-4">
          <Button type="button" variant="secondary" onClick={() => setEditing(true)}>
            {t('edit.open')}
          </Button>
        </div>
      ) : null}
      {b.kind === 'PUBLIC' ? (
        <section className="mt-6" aria-label={t('claims.title')}>
          <h2 className="text-[17px] font-semibold">{t('claims.title')}</h2>
          <ClaimCodeOrder batch={b} readOnly={readOnly} onOrdered={reload} />
          <ClaimAssociations
            batchId={b.batch_id}
            codesOrdered={b.claim_codes_issued}
            readOnly={readOnly}
          />
        </section>
      ) : null}
      <PreloadCatchUp
        batchId={b.batch_id}
        hasPreload={b.preload_promo_amount > 0}
        readOnly={readOnly}
        onProgress={reload}
      />
      <h2 className="mb-3 mt-8 text-[17px] font-semibold">{t('inv.title')}</h2>
      <div className="space-y-4">
        <KeyFigures items={figures.slice(0, 4)} />
        <KeyFigures items={figures.slice(4, 8)} />
        <KeyFigures items={figures.slice(8)} />
      </div>
      {editing ? (
        <BatchEditDialog
          batch={b}
          onDone={() => {
            setEditing(false);
            reload();
          }}
          onClose={() => setEditing(false)}
          onConflict={() => {
            setStale(true);
            setEditing(false);
            reload();
          }}
        />
      ) : null}
      {target ? (
        <WriteDialog<Ok<'setMediaBatchStatus'>>
          title={t(`move.${target}`)}
          summary={
            <>
              <p>
                {t('move.summary', {
                  from: enumLabel(t, 'status', b.status),
                  to: enumLabel(t, 'status', target),
                })}
              </p>
              {target === 'SUSPENDED' ? (
                <p className="mt-2 text-xs text-ink2">{t('move.suspendWarning')}</p>
              ) : null}
            </>
          }
          reason={
            target === 'SUSPENDED'
              ? { label: t('move.reason'), required: true, maxLength: 500 }
              : undefined
          }
          run={run}
          onDone={() => {
            setStale(false);
            setTarget(null);
            reload();
          }}
          onClose={() => setTarget(null)}
        />
      ) : null}
    </>
  );
}
