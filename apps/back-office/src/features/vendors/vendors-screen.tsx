'use client';
// MCH-04/05 : vendeurs d'un commerçant, création, statut et PIN. Le commerçant est celui de la personne
// (attribution `MERCHANT`) ; le prestataire et l'organisateur (ORG-24, ADR-377) choisissent parmi les commerçants de
// leur périmètre (`listMerchants`). L'API borne la lecture de l'organisateur à ses commerçants internes : un autre
// commerçant rend un `404`, affiché sans en dire la cause. Les actions sont celles de `operation-roles.ts`.
import { useObjectNames } from '@/lib/names/use-object-name';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { DataTable } from '@/components/data-table';
import { ErrorBanner } from '@/components/error-banner';
import { LoadMore } from '@/components/load-more';
import { ObjectLabel } from '@/components/object-label';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { useOptionsFrom } from '@/components/ui/use-options';
import { WriteDialog } from '@/components/write-dialog';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { useCursorList } from '@/lib/api/use-cursor-list';
import type { components } from '@cashless/contracts';
import { useCommonT, useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { VENDOR_MESSAGES } from './messages';
import { UnlockDialog } from '@/features/staff/user-actions';
import { PinDialog } from './pin-dialog';
import { PosAccessDialog, PosAccessState } from './pos-access';
import { VendorDetail } from './vendor-detail';

type Vendor = components['schemas']['Vendor'];
type MerchantRow = { merchant_id: string; legal_name: string };
const merchantOption = (m: MerchantRow) => ({
  value: m.merchant_id,
  label: m.legal_name,
});

export function VendorsScreen() {
  return (
    <RequireOperation op="listVendors">
      <Screen />
    </RequireOperation>
  );
}

function Screen() {
  const t = useT(VENDOR_MESSAGES);
  const { profile, operatorId, roles } = useStaff();
  const organizerOnly =
    roles.has('ORGANIZER_ADMIN') && !roles.has('OPERATOR_ADMIN') && !roles.has('MERCHANT_ADMIN');
  const own = [
    ...new Set(
      profile.assignments
        .filter((a) => a.scope_type === 'MERCHANT' && a.scope_id)
        .map((a) => a.scope_id as string),
    ),
  ];
  return (
    <>
      <PageHeader title={t('title')} />
      {organizerOnly ? (
        <Banner tone="info" className="mb-3">
          {t('org.hint')}
        </Banner>
      ) : null}
      {own.length > 0 ? (
        <OwnMerchants ids={own} />
      ) : operatorId !== '' ? (
        <OperatorMerchants operatorId={operatorId} />
      ) : (
        <Banner tone="info">{t('noMerchant')}</Banner>
      )}
    </>
  );
}

function OwnMerchants({ ids }: { ids: string[] }) {
  const t = useT(VENDOR_MESSAGES);
  const [picked, setPicked] = useState(ids[0] ?? '');
  const names = useObjectNames(ids.map((id) => ({ type: 'merchant' as const, id })));
  return (
    <>
      {ids.length > 1 ? (
        <div className="mb-4">
          <Combobox
            id="vendor-merchant"
            label={t('merchant')}
            options={ids.map((m, i) => ({ value: m, label: names[i] ?? m.slice(0, 8) }))}
            value={picked || null}
            onChange={(v) => setPicked(v ?? '')}
            emptyText={t('combo.empty')}
          />
        </div>
      ) : (
        <p className="mb-4 text-sm text-ink2">
          {t('merchant')} : <ObjectLabel type="merchant" id={picked} />
        </p>
      )}
      {picked ? <Vendors merchantId={picked} /> : null}
    </>
  );
}

function OperatorMerchants({ operatorId }: { operatorId: string }) {
  const t = useT(VENDOR_MESSAGES);
  const [picked, setPicked] = useState('');
  const list = useCursorList<MerchantRow>(
    'listMerchants',
    { operator_id: operatorId },
    { limit: 100 },
  );
  const merchantOptions = useOptionsFrom(list.items, merchantOption);
  return (
    <>
      {list.error ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      <div className="mb-4">
        <Combobox
          id="vendor-merchant"
          label={t('merchant')}
          placeholder={t('merchant.choose')}
          options={merchantOptions}
          value={picked || null}
          onChange={(v) => setPicked(v ?? '')}
          loading={list.loading}
          emptyText={t('combo.empty')}
        />
        <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      </div>
      {picked ? (
        <Vendors merchantId={picked} />
      ) : (
        <p className="text-sm text-ink2">{t('merchant.pick')}</p>
      )}
    </>
  );
}

type Dialog =
  | { kind: 'create' }
  | { kind: 'pin'; vendor: Vendor }
  | { kind: 'status'; vendor: Vendor }
  | { kind: 'unlock'; vendor: Vendor }
  | { kind: 'detail'; vendor: Vendor }
  | { kind: 'pos'; vendor: Vendor }
  | null;

function Vendors({ merchantId }: { merchantId: string }) {
  const t = useT(VENDOR_MESSAGES);
  const tc = useCommonT();
  const qc = useQueryClient();
  const { can } = useStaff();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [capRefused, setCapRefused] = useState(false);
  const list = useCursorList<Vendor>('listVendors', { merchant_id: merchantId });
  const reload = (): void => void qc.invalidateQueries({ queryKey: ['listVendors'] });
  // Commerçant hors du périmètre, externe ou inexistant : même `404`, même texte (ADR-377).
  const notFound = list.error instanceof ApiFailure && list.error.status === 404;

  const runStatus =
    (vendor: Vendor) =>
    async (idempotencyKey: string): Promise<unknown> => {
      const status = vendor.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
      setCapRefused(false);
      try {
        return await bffPost(
          'setVendorStatus',
          { vendor_id: vendor.vendor_id },
          { status },
          { idempotencyKey },
        );
      } catch (err) {
        if (err instanceof ApiFailure && err.status === 409) {
          // Réactivation d'un vendeur resté désactivé : c'est le plafond de 100 par point de vente.
          if (status === 'ACTIVE' && err.code === 'CONFLICT_STATE') {
            const fresh = await bffGet<Vendor>('getVendor', { vendor_id: vendor.vendor_id });
            if (fresh.status !== 'ACTIVE') {
              setCapRefused(true);
              throw err;
            }
          }
          // Le vendeur a changé entre-temps : on recharge la liste et on le dit.
          setNotice(t('status.stale'));
          setDialog(null);
          reload();
        }
        throw err;
      }
    };

  return (
    <>
      <div className="mb-3 flex justify-end">
        {can('createVendor') ? (
          <Button onClick={() => setDialog({ kind: 'create' })}>{t('create.open')}</Button>
        ) : null}
      </div>
      {notice ? (
        <Banner tone="success" className="mb-3">
          {notice}
        </Banner>
      ) : null}
      {dialog?.kind === 'detail' ? (
        <VendorDetail vendorId={dialog.vendor.vendor_id} onClose={() => setDialog(null)} />
      ) : null}
      {notFound ? <Banner tone="info">{t('list.notFound')}</Banner> : null}
      {list.error && !notFound ? <ErrorBanner error={list.error} onRetry={list.reload} /> : null}
      {list.loading && list.items.length === 0 ? (
        <p className="text-sm text-ink2">{tc('loading')}</p>
      ) : !list.error ? (
        <DataTable<Vendor>
          emptyText={t('empty')}
          rows={list.items}
          rowKey={(v) => v.vendor_id}
          columns={[
            {
              key: 'name',
              header: t('col.name'),
              cell: (v) => (
                <button
                  type="button"
                  className="text-left underline-offset-2 hover:underline"
                  aria-label={t('detail.open', { name: v.display_name })}
                  onClick={() => setDialog({ kind: 'detail', vendor: v })}
                >
                  {v.display_name}
                </button>
              ),
            },
            {
              key: 'status',
              header: t('col.status'),
              cell: (v) => (
                <>
                  <Badge tone={v.status === 'ACTIVE' ? 'ok' : 'neutral'}>
                    {t(`status.${v.status}`)}
                  </Badge>
                  {v.state ? (
                    <Badge tone={v.state === 'ACTIVE' ? 'ok' : 'neutral'} className="ml-1">
                      {t(`state.${v.state}`)}
                    </Badge>
                  ) : null}
                  {v.locked ? <p className="mt-1 text-xs text-orange">{t('locked')}</p> : null}
                </>
              ),
            },
            {
              key: 'pos',
              header: t('col.pos'),
              cell: (v) => <PosAccessState vendor={v} />,
            },
            {
              key: 'actions',
              header: t('col.actions'),
              cell: (v) => (
                <div className="flex flex-wrap gap-2">
                  {can('setVendorPin') ? (
                    <Button
                      variant="secondary"
                      onClick={() => setDialog({ kind: 'pin', vendor: v })}
                    >
                      {t('pin.open')}
                    </Button>
                  ) : null}
                  {can('unlockVendor') && (v.state === 'LOCKED' || v.locked) ? (
                    <Button
                      variant="secondary"
                      onClick={() => setDialog({ kind: 'unlock', vendor: v })}
                    >
                      {t('unlock.open')}
                    </Button>
                  ) : null}
                  {can('setVendorPosAccess') ? (
                    <Button
                      variant="secondary"
                      aria-label={t('pos.open.label', { name: v.display_name })}
                      onClick={() => {
                        setNotice(null);
                        setDialog({ kind: 'pos', vendor: v });
                      }}
                    >
                      {t('pos.open')}
                    </Button>
                  ) : null}
                  {can('setVendorStatus') ? (
                    <Button
                      variant="secondary"
                      onClick={() => setDialog({ kind: 'status', vendor: v })}
                    >
                      {v.status === 'ACTIVE' ? t('status.disable') : t('status.enable')}
                    </Button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      ) : null}
      <LoadMore hasMore={list.hasMore} onLoadMore={list.loadMore} loading={list.loading} />
      {dialog?.kind === 'create' ? (
        <PinDialog
          kind="create"
          merchantId={merchantId}
          onClose={() => setDialog(null)}
          onDone={() => {
            setNotice(t('create.done'));
            setDialog(null);
          }}
        />
      ) : null}
      {dialog?.kind === 'pin' ? (
        <PinDialog
          kind="pin"
          vendorId={dialog.vendor.vendor_id}
          vendorName={dialog.vendor.display_name}
          onClose={() => setDialog(null)}
          onDone={() => {
            // Message sans le secret.
            setNotice(t('pin.done'));
            setDialog(null);
          }}
        />
      ) : null}
      {dialog?.kind === 'unlock' ? (
        <UnlockDialog
          kind="vendor"
          id={dialog.vendor.vendor_id}
          name={dialog.vendor.display_name}
          onDone={() => {
            setNotice(t('unlock.done'));
            setDialog(null);
            reload();
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'pos' ? (
        <PosAccessDialog
          vendor={dialog.vendor}
          onDone={() => {
            setNotice(t('pos.done'));
            setDialog(null);
            reload();
          }}
          onClose={() => {
            setDialog(null);
            reload();
          }}
        />
      ) : null}
      {dialog?.kind === 'status' ? (
        <WriteDialog<unknown>
          title={dialog.vendor.status === 'ACTIVE' ? t('status.disable') : t('status.enable')}
          summary={
            <p>
              {dialog.vendor.display_name} :{' '}
              {dialog.vendor.status === 'ACTIVE'
                ? t('status.disable.summary')
                : t('status.enable.summary')}
            </p>
          }
          run={runStatus(dialog.vendor)}
          describeFailure={() => (capRefused ? t('status.cap') : undefined)}
          onDone={() => {
            setNotice(null);
            setDialog(null);
            reload();
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}
