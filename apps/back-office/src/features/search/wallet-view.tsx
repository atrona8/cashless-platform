'use client';
import { useQuery } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { Uv } from '@/components/uv';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useT } from '@/lib/i18n';
import { KycPanel } from '@/features/kyc/kyc-panel';
import { enumLabel, SEARCH_MESSAGES } from './messages';

/** Portefeuille d'après l'API ; `customer_ref` est affiché tel que rendu (masqué par l'API). */
export function WalletView({ walletId }: { walletId: string }) {
  const t = useT(SEARCH_MESSAGES);
  const tc = useCommonT();
  const q = useQuery({
    queryKey: ['getWalletOverview', walletId],
    queryFn: () => bffGet<Ok<'getWalletOverview'>>('getWalletOverview', { wallet_id: walletId }),
  });
  if (q.isPending) return <p className="text-sm text-slate-600">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const w = q.data;
  const money = (minor: number) => <Uv minor={minor} />;
  return (
    <Card>
      <CardContent className="pt-6">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Row label={t('wallet.status')}>
            <Badge>{enumLabel(t, 'walletStatus', w.status)}</Badge>
          </Row>
          <Row label={t('wallet.event')}>{w.event_id}</Row>
          <Row label={t('wallet.paid')}>{money(w.paid_balance)}</Row>
          <Row label={t('wallet.promo')}>{money(w.promo_balance)}</Row>
          <Row label={t('wallet.deposit')}>{money(w.deposit)}</Row>
          <Row label={t('wallet.customer')}>{w.customer_ref ?? t('wallet.noCustomer')}</Row>
        </dl>
        <h3 className="mt-4 text-sm font-medium">{t('wallet.media')}</h3>
        {w.media.length === 0 ? (
          <p className="text-sm text-slate-600">{t('wallet.noMedia')}</p>
        ) : (
          <ul className="mt-1 space-y-1 text-sm">
            {w.media.map((m) => (
              <li key={m.media_id} className="flex items-center gap-2">
                <span>{m.printed_number ?? m.media_id}</span>
                <Badge>{enumLabel(t, 'mediaStatus', m.status)}</Badge>
              </li>
            ))}
          </ul>
        )}
        <KycPanel walletId={walletId} />
      </CardContent>
    </Card>
  );
}

export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}
