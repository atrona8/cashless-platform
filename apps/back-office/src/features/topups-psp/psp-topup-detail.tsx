'use client';
// Détail d'une recharge PSP (`getPspTopup`), ouvert depuis une anomalie `PSP_TOPUP_*`. `404` neutre : « Recharge
// introuvable » sans dire pourquoi (autre prestataire, autre personne, identifiant inconnu). Aucun lien de paiement
// (`checkout_url`) ni identifiant de portefeuille n'est affiché.
import { useQuery } from '@tanstack/react-query';
import { DateTime } from '@/components/date-time';
import { ErrorBanner } from '@/components/error-banner';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/page-header';
import { RequireOperation } from '@/components/require-operation';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Banner } from '@/components/ui/banner';
import { Card, CardContent } from '@/components/ui/card';
import { KeyValueList } from '@/components/ui/key-value';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useCommonT, useLocale, useT } from '@/lib/i18n';
import { PSP_TOPUP_MESSAGES } from './messages';

const TONES: Record<string, BadgeTone> = {
  PENDING: 'info',
  SUCCEEDED: 'ok',
  FAILED: 'danger',
  EXPIRED: 'neutral',
  CANCELLED: 'neutral',
};

export function PspTopupDetail({ topupId }: { topupId: string }) {
  return (
    <RequireOperation op="getPspTopup">
      <Detail topupId={topupId} />
    </RequireOperation>
  );
}

function Detail({ topupId }: { topupId: string }) {
  const t = useT(PSP_TOPUP_MESSAGES);
  const tc = useCommonT();
  const locale = useLocale();
  const q = useQuery({
    queryKey: ['getPspTopup', topupId],
    queryFn: () => bffGet<Ok<'getPspTopup'>>('getPspTopup', { topup_id: topupId }),
    retry: false,
  });
  const back = { href: `/${locale}/anomalies`, label: t('back') };
  if (q.isPending) return <p className="text-sm text-ink2">{tc('loading')}</p>;
  if (q.error instanceof ApiFailure && q.error.status === 404) {
    return (
      <>
        <PageHeader title={t('title')} back={back} />
        <Banner tone="info">{t('notFound')}</Banner>
      </>
    );
  }
  if (q.error) return <ErrorBanner error={q.error} onRetry={() => void q.refetch()} />;
  const p = q.data;
  const none = t('f.none');
  const statusKey = `status.${p.status}`;
  return (
    <>
      <PageHeader
        title={t('title')}
        subtitle={p.topup_id}
        back={back}
        actions={<Badge tone={TONES[p.status] ?? 'neutral'}>{t(statusKey)}</Badge>}
      />
      <Card>
        <CardContent className="pt-6">
          <KeyValueList
            items={[
              { label: t('f.provider'), value: p.provider },
              { label: t('f.reference'), value: p.provider_reference ?? none },
              { label: t('f.amount'), value: <Money minor={p.amount} currency={p.currency} /> },
              { label: t('f.expires'), value: p.expires_at ? <DateTime iso={p.expires_at} /> : none },
              { label: t('f.transaction'), value: p.transaction_id?.slice(0, 8) ?? none },
              { label: t('f.failure'), value: p.failure_reason ?? none },
            ]}
          />
        </CardContent>
      </Card>
    </>
  );
}
