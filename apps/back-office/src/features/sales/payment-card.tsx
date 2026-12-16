'use client';
// Détail d'un paiement (`getPayment`) sous la fiche de vente. Aucun identifiant de bracelet ni de portefeuille :
// seulement ce que la fiche de vente montre déjà, plus le numéro de reçu. `404` neutre : la carte n'apparaît pas.
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { KeyValueList } from '@/components/ui/key-value';
import { DateTime } from '@/components/date-time';
import { ApiFailure, bffGet } from '@/lib/api/bff-client';
import type { Ok } from '@/lib/api/types';
import { useT } from '@/lib/i18n';
import { useStaff } from '@/lib/staff/staff-context';
import { salesMessages } from './messages';

export function PaymentCard({
  transactionId,
  timeZone,
}: {
  transactionId: string;
  timeZone?: string;
}) {
  const t = useT(salesMessages);
  const { can } = useStaff();
  const q = useQuery({
    queryKey: ['payment', transactionId],
    queryFn: () => bffGet<Ok<'getPayment'>>('getPayment', { transaction_id: transactionId }),
    enabled: can('getPayment'),
    retry: false,
  });
  if (!can('getPayment') || q.isPending) return null;
  if (q.error) {
    if (q.error instanceof ApiFailure && q.error.status === 404) return null;
    return <p className="mb-6 text-sm text-ink2">{t('payment.error')}</p>;
  }
  const p = q.data;
  if (!p) return null;
  const none = '—';
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>{t('payment.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <KeyValueList
          items={[
            { label: t('payment.receipt'), value: p.receipt_number ?? none },
            { label: t('payment.type'), value: p.type },
            {
              label: t('payment.recorded'),
              value: <DateTime iso={p.recorded_at} timeZone={timeZone} />,
            },
            {
              label: t('payment.channel'),
              value: p.channel ? t(`payment.channel.${p.channel}`) : none,
            },
            ...(p.reverses_id
              ? [{ label: t('payment.reverses'), value: p.reverses_id.slice(0, 8) }]
              : []),
          ]}
        />
      </CardContent>
    </Card>
  );
}
