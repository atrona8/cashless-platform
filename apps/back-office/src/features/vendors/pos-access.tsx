'use client';
// Points de vente d'un vendeur (ADR-277) : état (liste et fiche) et réglage (`setVendorPosAccess`). Le serveur
// remplace la liste ENTIÈRE et le contrat n'a ni version ni condition d'écriture : l'état est relu juste avant
// l'envoi, et rien ne part s'il n'est plus celui qui a été montré. LIMITE : une écriture faite entre cette
// relecture et l'envoi est écrasée sans être détectée.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ErrorBanner } from '@/components/error-banner';
import { Banner } from '@/components/ui/banner';
import { WriteDialog } from '@/components/write-dialog';
import { ApiFailure, bffGet, bffPost } from '@/lib/api/bff-client';
import { useCommonT, useT, type TFunction } from '@/lib/i18n';
import type { components } from '@cashless/contracts';
import { VENDOR_MESSAGES } from './messages';
import { useMerchantPos, type MerchantPos } from './use-merchant-pos';

type Vendor = components['schemas']['Vendor'];
type Access = components['schemas']['VendorPosAccess'];

/** Borne du contrat (`pos_ids.maxItems`). */
const MAX_POS = 100;
const STALE = 'STALE';

function sameAccess(a: Access, b: Access): boolean {
  if (a.access !== b.access) return false;
  const other = new Set(b.pos_ids ?? []);
  return (a.pos_ids ?? []).length === other.size && (a.pos_ids ?? []).every((i) => other.has(i));
}

function stateLabel(access: Access, catalogue: MerchantPos[] | undefined, t: TFunction): string {
  if (access.access === 'ALL') return t('pos.all');
  const ids = access.pos_ids ?? [];
  if (!catalogue) return t('pos.count', { n: ids.length });
  const named = catalogue
    .filter((p) => ids.includes(p.pos_id))
    .map((p) => `${p.name} (${p.event_name})`);
  const hidden = ids.length - named.length;
  if (hidden > 0) named.push(t('pos.hidden', { n: hidden }));
  return named.join(', ');
}

/** État montré dans la liste et la fiche ; les points de vente ne sont lus que pour « certains ». */
export function PosAccessState({ vendor }: { vendor: Vendor }) {
  const t = useT(VENDOR_MESSAGES);
  const access = vendor.pos_access;
  const catalogue = useMerchantPos(vendor.merchant_id, access?.access === 'SELECTED');
  return <span>{access ? stateLabel(access, catalogue.data, t) : t('none')}</span>;
}

export function PosAccessDialog({
  vendor,
  onDone,
  onClose,
}: {
  vendor: Vendor;
  onDone: () => void;
  onClose: () => void;
}) {
  const t = useT(VENDOR_MESSAGES);
  const tc = useCommonT();
  const qc = useQueryClient();
  const catalogue = useMerchantPos(vendor.merchant_id, true);
  const current = useQuery<Vendor>({
    queryKey: ['getVendor', vendor.vendor_id, 'pos-access'],
    queryFn: () => bffGet<Vendor>('getVendor', { vendor_id: vendor.vendor_id }),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  // `shown` : l'état montré à la personne, comparé à la relecture avant l'envoi.
  const [shown, setShown] = useState<Access | null>(null);
  const [mode, setMode] = useState<Access['access']>('ALL');
  const [picked, setPicked] = useState<string[]>([]);
  const adopt = (access: Access): void => {
    setShown(access);
    setMode(access.access);
    setPicked(access.pos_ids ?? []);
  };
  const first = current.data;
  useEffect(() => {
    if (first && !shown) adopt(first.pos_access ?? { access: 'ALL' });
  }, [first, shown]);

  const points = catalogue.data;
  const next: Access = mode === 'ALL' ? { access: 'ALL' } : { access: 'SELECTED', pos_ids: picked };
  // Choisis (ou enregistrés) mais absents de la liste lue : montrés, jamais retirés en silence.
  const unlisted = [...new Set([...(shown?.pos_ids ?? []), ...picked])].filter(
    (i) => !points?.some((p) => p.pos_id === i),
  );
  const events = [...new Set(points?.map((p) => p.event_id) ?? [])];
  const empty = mode === 'SELECTED' && picked.length === 0;
  const tooMany = mode === 'SELECTED' && picked.length > MAX_POS;
  const ready = shown !== null && points !== undefined;

  const run = async (idempotencyKey: string): Promise<unknown> => {
    const fresh = await bffGet<Vendor>('getVendor', { vendor_id: vendor.vendor_id });
    const now = fresh.pos_access ?? { access: 'ALL' };
    // Déjà l'état demandé (notre envoi précédent d'issue inconnue, ou le même choix) : rien à écraser.
    if (shown && !sameAccess(now, shown) && !sameAccess(now, next)) {
      adopt(now);
      throw new ApiFailure({ status: 409, code: 'CONFLICT_STATE', reason: STALE });
    }
    try {
      return await bffPost('setVendorPosAccess', { vendor_id: vendor.vendor_id }, next, {
        idempotencyKey,
      });
    } catch (err) {
      if (err instanceof ApiFailure && err.code === 'VALIDATION_FAILED') {
        void qc.invalidateQueries({ queryKey: ['merchantPos'] });
      }
      throw err;
    }
  };

  const describe = (f: ApiFailure): string | undefined => {
    if (f.reason === STALE) return t('pos.stale');
    if (f.status === 409 && f.code === 'CONFLICT_STATE') return t('pos.cap');
    if (f.code === 'VALIDATION_FAILED') return t('pos.gone');
    if (f.status === 404) return t('detail.notFound');
    return undefined;
  };

  const option = (id: string, label: string, abandon: () => void) => (
    <label key={id} className="flex items-start gap-2 py-1">
      <input
        type="checkbox"
        checked={picked.includes(id)}
        onChange={(e) => {
          abandon();
          setPicked(e.target.checked ? [...picked, id] : picked.filter((i) => i !== id));
        }}
      />
      <span className="break-words">{label}</span>
    </label>
  );
  const radio = (value: Access['access'], label: string, abandon: () => void) => (
    <label className="flex items-start gap-2 py-1">
      <input
        type="radio"
        name="pos-access"
        checked={mode === value}
        disabled={value === 'SELECTED' && points?.length === 0 && picked.length === 0}
        onChange={() => {
          abandon();
          setMode(value);
        }}
      />
      <span>{label}</span>
    </label>
  );

  return (
    <WriteDialog<unknown>
      title={t('pos.title', { name: vendor.display_name })}
      summary={<p>{t('pos.disableHint')}</p>}
      blocked={!ready || empty || tooMany}
      confirmLabel={t('pos.save')}
      describeFailure={describe}
      run={run}
      onDone={onDone}
      onClose={onClose}
      extra={(abandon) => (
        <div className="text-sm">
          {current.error ? (
            <ErrorBanner error={current.error} onRetry={() => void current.refetch()} />
          ) : null}
          {catalogue.error ? (
            <>
              <Banner tone="danger">{t('pos.catalogueError')}</Banner>
              <ErrorBanner error={catalogue.error} onRetry={() => void catalogue.refetch()} />
            </>
          ) : null}
          {!ready && !current.error && !catalogue.error ? <p>{tc('loading')}</p> : null}
          {shown && points ? (
            <>
              <p className="mb-2 break-words text-ink2">
                {t('pos.current', { state: stateLabel(shown, points, t) })}
              </p>
              <fieldset>
                <legend className="sr-only">{t('col.pos')}</legend>
                {radio('ALL', t('pos.mode.all'), abandon)}
                {radio('SELECTED', t('pos.mode.selected'), abandon)}
              </fieldset>
              {points.length === 0 ? <p className="mt-1">{t('pos.empty')}</p> : null}
              {mode === 'SELECTED' ? (
                <div className="mt-2 max-h-64 overflow-y-auto rounded-r border border-line p-3">
                  {events.map((eventId) => {
                    const own = points.filter((p) => p.event_id === eventId);
                    return (
                      <fieldset key={eventId} className="mb-2">
                        <legend className="font-semibold">{own[0]!.event_name}</legend>
                        {own.map((p) => option(p.pos_id, p.name, abandon))}
                      </fieldset>
                    );
                  })}
                  {unlisted.map((id) =>
                    option(id, t('pos.hiddenItem', { id: id.slice(0, 8) }), abandon),
                  )}
                </div>
              ) : null}
              <div role={empty || tooMany ? 'alert' : undefined} className="mt-1 text-xs text-red">
                {empty ? t('pos.needOne') : tooMany ? t('pos.tooMany') : ''}
              </div>
            </>
          ) : null}
        </div>
      )}
    />
  );
}
