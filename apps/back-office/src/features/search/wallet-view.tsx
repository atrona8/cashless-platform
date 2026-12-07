'use client';
import { useQuery } from '@tanstack/react-query';
import { ErrorBanner } from '@/components/error-banner';
import { Uv } from '@/components/uv';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { KeyFigures } from '@/components/ui/key-figures';
import { KeyValueList } from '@/components/ui/key-value';
import { bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useT } from '@/lib/i18n';
import { KycPanel } from '@/features/kyc/kyc-panel';
import { enumLabel, SEARCH_MESSAGES } from './messages';
import { ObjectLabel } from '@/components/object-label';

/** Portefeuille d'après l'API ; `customer_ref` est affiché tel que rendu (masqué par l'API). */
export function WalletView({ walletId }: { walletId: string }) {
  const t = useT(SEARCH_MESSAGES);
  const tc = useCommonT();
  const q = useQuery({
    queryKey: ['getWalletOverview', walletId],
    queryFn: () => bffGet<Ok<'getWalletOverview'>>('getWalletOverview', { wallet_id: walletId }),
  });
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const w = q.data;
  const money = (minor: number) => <Uv minor={minor} />;
  return (
    <Card>
      <CardContent className="pt-6">
        <KeyFigures
          items={[
            { label: t('wallet.paid'), value: money(w.paid_balance) },
            { label: t('wallet.promo'), value: money(w.promo_balance) },
            { label: t('wallet.deposit'), value: money(w.deposit) },
          ]}
        />
        <div className="mt-4">
          <KeyValueList
            variant="rows"
            items={[
              {
                label: t('wallet.status'),
                value: <Badge>{enumLabel(t, 'walletStatus', w.status)}</Badge>,
              },
              { label: t('wallet.event'), value: <ObjectLabel type="event" id={w.event_id} /> },
              { label: t('wallet.customer'), value: w.customer_ref ?? t('wallet.noCustomer') },
            ]}
          />
        </div>
        <h3 className="mt-4 text-sm font-semibold">{t('wallet.media')}</h3>
        {w.media.length === 0 ? (
          <p className="text-sm text-ink2">{t('wallet.noMedia')}</p>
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
