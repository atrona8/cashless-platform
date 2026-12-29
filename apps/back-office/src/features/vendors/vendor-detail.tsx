'use client';
// Fiche d'un vendeur (`getVendor`), ouverte depuis la liste pour tout rôle lecteur. Lecture seule : ni PIN, ni code
// d'activation, ni empreinte (le contrat n'en rend aucun). Un vendeur inconnu, d'un autre périmètre ou refusé
// (ADR-377) affiche LE MÊME texte : aucun oracle sur la cause.
import { useQuery } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { ObjectLabel } from '@/components/object-label';
import { Badge } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Button } from '@/components/ui/button';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import { useCommonT, useT } from '@/lib/i18n';
import type { components } from '@cashless/contracts';
import { VENDOR_MESSAGES } from './messages';
import { PosAccessState } from './pos-access';

type Vendor = components['schemas']['Vendor'];

export function VendorDetail({ vendorId, onClose }: { vendorId: string; onClose: () => void }) {
  const t = useT(VENDOR_MESSAGES);
  const tc = useCommonT();
  const q = useQuery<Vendor>({
    queryKey: ['getVendor', vendorId],
    retry: false,
    queryFn: () => bffGet<Vendor>('getVendor', { vendor_id: vendorId }),
  });
  const hidden =
    q.error instanceof ApiFailure && (q.error.status === 404 || q.error.status === 403);
  const vendor = q.data;
  return (
    <section
      aria-label={t('detail.title', { name: vendor?.display_name ?? '' })}
      className="mb-6 rounded-r2 border border-line p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold">
          {vendor ? t('detail.title', { name: vendor.display_name }) : t('detail.heading')}
        </h3>
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          {t('detail.close')}
        </Button>
      </div>
      {q.isPending ? <p className="text-sm text-ink2">{tc('loading')}</p> : null}
      {hidden ? <Banner tone="info">{t('detail.notFound')}</Banner> : null}
      {q.error && !hidden ? <ErrorBanner error={q.error} onRetry={() => void q.refetch()} /> : null}
      {vendor ? (
        <div className="space-y-2 text-sm">
          <p className="flex flex-wrap items-center gap-2">
            <Badge tone={vendor.status === 'ACTIVE' ? 'ok' : 'neutral'}>
              {t(`status.${vendor.status}`)}
            </Badge>
            {vendor.state ? (
              <Badge tone={vendor.state === 'ACTIVE' ? 'ok' : 'neutral'}>
                {t(`state.${vendor.state}`)}
              </Badge>
            ) : null}
          </p>
          {vendor.locked ? <p className="text-xs text-orange">{t('locked')}</p> : null}
          <p>
            {t('detail.merchant')} : <ObjectLabel type="merchant" id={vendor.merchant_id} />
          </p>
          <p className="break-words">
            {t('col.pos')} : <PosAccessState vendor={vendor} />
          </p>
        </div>
      ) : null}
    </section>
  );
}
